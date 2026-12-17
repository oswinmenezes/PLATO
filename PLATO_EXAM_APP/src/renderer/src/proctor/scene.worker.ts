/// <reference lib="webworker" />
// Runs the D-FINE scene detector off the UI thread: phones and people.
//
// D-FINE-S (Objects365 pre-training, COCO fine-tuning) sees the whole frame at
// 640×640. It is much better than mobile SSD models at phones seen from the
// back or side, tilted, in a hand, at the ear or lying on a desk, and at people
// whose face is not visible: seen from behind, side-on, or partly out of frame.
// It runs on the GPU through WebGPU, or on CPU threads as a fallback.
import * as ort from 'onnxruntime-web/webgpu'
import { mergeHits, type Hit, type SceneWorkerRequest, type SceneWorkerResponse } from './scene-shared'

const SIZE = 640
/** COCO class indices in the model's 80 outputs. */
const PERSON_CLASS = 0
const PHONE_CLASS = 67
/** Hits below this are dropped here; the monitor applies the exam's own thresholds. */
const MIN_SCORE = 0.2

let session: ort.InferenceSession | null = null
const canvas = new OffscreenCanvas(SIZE, SIZE)
const ctx = canvas.getContext('2d', { willReadFrequently: true })!
const pixels = new Float32Array(3 * SIZE * SIZE)

const post = (msg: SceneWorkerResponse) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg)
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))

/** Stretches the frame to 640×640 (the model's training resize) as planar RGB in 0–1. */
function toTensor(frame?: ImageBitmap) {
  if (frame) ctx.drawImage(frame, 0, 0, SIZE, SIZE)
  else ctx.clearRect(0, 0, SIZE, SIZE)
  const rgba = ctx.getImageData(0, 0, SIZE, SIZE).data
  const plane = SIZE * SIZE
  for (let i = 0, p = 0; p < plane; i += 4, p++) {
    pixels[p] = rgba[i] / 255
    pixels[p + plane] = rgba[i + 1] / 255
    pixels[p + 2 * plane] = rgba[i + 2] / 255
  }
  return new ort.Tensor('float32', pixels, [1, 3, SIZE, SIZE])
}

async function infer(s: ort.InferenceSession, frame?: ImageBitmap): Promise<{ phones: Hit[]; people: Hit[] }> {
  const out = await s.run({ [s.inputNames[0]]: toTensor(frame) })
  const logits = out[s.outputNames.find((n) => n.includes('logit')) ?? s.outputNames[0]]
  const boxes = out[s.outputNames.find((n) => n.includes('box')) ?? s.outputNames[1]]
  const [, queries, classes] = logits.dims as number[]
  const L = logits.data as Float32Array
  const B = boxes.data as Float32Array
  const phones: Hit[] = []
  const people: Hit[] = []
  for (let q = 0; q < queries; q++) {
    const phone = sigmoid(L[q * classes + PHONE_CLASS])
    const person = sigmoid(L[q * classes + PERSON_CLASS])
    if (phone < MIN_SCORE && person < MIN_SCORE) continue
    // Boxes are centre/size, normalised to the input (and therefore to the original frame).
    const [cx, cy, w, h] = [B[q * 4], B[q * 4 + 1], B[q * 4 + 2], B[q * 4 + 3]]
    const box = { x: cx - w / 2, y: cy - h / 2, w, h }
    if (phone >= MIN_SCORE) phones.push({ ...box, score: phone })
    if (person >= MIN_SCORE) people.push({ ...box, score: person })
  }
  return {
    phones: mergeHits(phones),
    // Someone standing right behind the candidate overlaps them a lot; only merge near-duplicates.
    people: mergeHits(people, { overlap: 0.6, maxArea: 1.01 })
  }
}

async function init(base: string): Promise<'GPU' | 'CPU'> {
  ort.env.logLevel = 'error' // "some nodes run on the CPU" is expected and harmless
  ort.env.wasm.wasmPaths = base + 'ort/'
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) >> 1)) : 1
  const res = await fetch(base + 'dfine/dfine_s_obj2coco.onnx')
  if (!res.ok) throw new Error(`Scene model missing (HTTP ${res.status}). Run "npm run fetch-models".`)
  const model = new Uint8Array(await res.arrayBuffer())

  let lastError: unknown = null
  const providers: ['webgpu' | 'wasm', 'GPU' | 'CPU'][] = [
    ['webgpu', 'GPU'],
    ['wasm', 'CPU']
  ]
  for (const [ep, label] of providers) {
    if (ep === 'webgpu' && !('gpu' in navigator)) continue
    try {
      const s = await ort.InferenceSession.create(model, {
        executionProviders: [ep],
        graphOptimizationLevel: 'all',
        logSeverityLevel: 3
      })
      await infer(s) // compiles the GPU kernels and proves the provider works
      session = s
      return label
    } catch (err) {
      lastError = err
      console.warn(`[scene] ${ep} unavailable`, err)
    }
  }
  throw lastError ?? new Error('No execution provider for the scene detector')
}

// Frames are processed strictly one at a time: they share the input buffer.
let queue: Promise<unknown> = Promise.resolve()

self.onmessage = (e: MessageEvent<SceneWorkerRequest>) => {
  const msg = e.data
  if (msg.type === 'init') {
    init(msg.base)
      .then((delegate) => post({ type: 'ready', delegate }))
      .catch((err) => post({ type: 'error', message: (err as Error)?.message ?? String(err) }))
    return
  }
  queue = queue.then(async () => {
    const t0 = performance.now()
    let result = { phones: [] as Hit[], people: [] as Hit[] }
    try {
      if (session) result = await infer(session, msg.frame)
    } catch (err) {
      console.warn('[scene] detection failed', err)
    } finally {
      msg.frame.close()
    }
    post({ type: 'result', id: msg.id, ...result, ms: Math.round(performance.now() - t0) })
  })
}
