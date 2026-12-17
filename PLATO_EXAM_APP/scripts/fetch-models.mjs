// Prepares the on-device ML models Plato needs so the app works fully offline.
//  - Face detection / landmarks / recognition: copied from @vladmandic/face-api
//  - Object detection (people, phones): COCO-SSD (MobileNet v2) downloaded once
//  - Phone detection: D-FINE-S (ONNX) + the ONNX Runtime Web WebAssembly runtime
import { mkdir, copyFile, writeFile, readdir, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'src', 'renderer', 'public', 'models')

const exists = (p) => access(p).then(() => true, () => false)

async function copyFaceModels() {
  const src = join(root, 'node_modules', '@vladmandic', 'face-api', 'model')
  if (!(await exists(src))) {
    console.warn('[models] @vladmandic/face-api not installed yet, skipping face models')
    return
  }
  const dest = join(outDir, 'face')
  await mkdir(dest, { recursive: true })
  const wanted = ['ssd_mobilenetv1', 'tiny_face_detector', 'face_landmark_68', 'face_recognition']
  const files = await readdir(src)
  let n = 0
  for (const f of files) {
    if (wanted.some((w) => f.startsWith(w + '_model') || f.startsWith(w + '.'))) {
      await copyFile(join(src, f), join(dest, f))
      n++
    }
  }
  console.log(`[models] face models ready (${n} files)`)
}

async function downloadCocoSsd() {
  const base = 'ssd_mobilenet_v2'
  const url = `https://storage.googleapis.com/tfjs-models/savedmodel/${base}/`
  const dest = join(outDir, 'coco-ssd')
  await mkdir(dest, { recursive: true })
  const manifestPath = join(dest, 'model.json')
  let manifest
  if (await exists(manifestPath)) {
    manifest = JSON.parse(await (await import('node:fs/promises')).readFile(manifestPath, 'utf8'))
  } else {
    const res = await fetch(url + 'model.json')
    if (!res.ok) throw new Error(`model.json: HTTP ${res.status}`)
    manifest = await res.json()
  }
  const shards = manifest.weightsManifest.flatMap((g) => g.paths)
  for (const shard of shards) {
    const p = join(dest, shard)
    if (await exists(p)) continue
    const res = await fetch(url + shard)
    if (!res.ok) throw new Error(`${shard}: HTTP ${res.status}`)
    await writeFile(p, Buffer.from(await res.arrayBuffer()))
    process.stdout.write('.')
  }
  await writeFile(manifestPath, JSON.stringify(manifest))
  console.log(`\n[models] object detector ready (${shards.length} shards)`)
}

async function preparePhoneDetector() {
  // ONNX Runtime's WebGPU build (with its CPU fallback) loads this glue + WebAssembly at runtime.
  const ortSrc = join(root, 'node_modules', 'onnxruntime-web', 'dist')
  const ortDest = join(outDir, 'ort')
  await mkdir(ortDest, { recursive: true })
  if (await exists(ortSrc)) {
    for (const f of ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) {
      await copyFile(join(ortSrc, f), join(ortDest, f))
    }
  } else {
    console.warn('[models] onnxruntime-web not installed yet, skipping runtime')
  }
  // D-FINE-S (Objects365 → COCO), Apache-2.0: https://huggingface.co/onnx-community/dfine_s_obj2coco-ONNX
  const dest = join(outDir, 'dfine')
  await mkdir(dest, { recursive: true })
  const model = join(dest, 'dfine_s_obj2coco.onnx')
  if (!(await exists(model))) {
    const url = 'https://huggingface.co/onnx-community/dfine_s_obj2coco-ONNX/resolve/main/onnx/model.onnx'
    const res = await fetch(url)
    if (!res.ok) throw new Error(`dfine_s_obj2coco: HTTP ${res.status}`)
    await writeFile(model, Buffer.from(await res.arrayBuffer()))
  }
}

try {
  await copyFaceModels()
  await downloadCocoSsd()
  await preparePhoneDetector()
} catch (err) {
  console.error('[models] failed to prepare models:', err.message)
  console.error('[models] re-run later with: npm run fetch-models')
}
