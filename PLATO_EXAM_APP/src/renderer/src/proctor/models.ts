// Loads every on-device model used for proctoring. Nothing leaves the machine.
import * as tf from '@tensorflow/tfjs'
import * as faceapi from '@vladmandic/face-api/dist/face-api.esm-nobundle.js'
import * as cocoSsd from '@tensorflow-models/coco-ssd'
import { SceneDetector } from './scene'

export { faceapi }
export type ObjectDetector = cocoSsd.ObjectDetection

export interface Models {
  /** COCO-SSD: fallback for people and phones if the scene detector cannot start. */
  detector: ObjectDetector
  scene: SceneDetector | null
  backend: string
}

const asset = (path: string) => new URL(path, window.location.href).toString()

let pending: Promise<Models> | null = null

export function loadModels(onProgress?: (label: string, pct: number) => void): Promise<Models> {
  if (!pending) {
    pending = doLoad(onProgress).catch((err) => {
      pending = null
      throw err
    })
  }
  return pending
}

async function doLoad(onProgress?: (label: string, pct: number) => void): Promise<Models> {
  const step = (label: string, pct: number) => onProgress?.(label, pct)

  step('Initialising GPU runtime', 5)
  tf.enableProdMode()
  let backend = 'webgl'
  try {
    if (!(await tf.setBackend('webgl'))) throw new Error('webgl unavailable')
  } catch {
    backend = 'cpu'
    await tf.setBackend('cpu')
  }
  await tf.ready()

  // face-api rewrites non-http absolute URLs (app://…) incorrectly, so hand it a
  // document-relative path; it resolves against the page in dev and production.
  const faceUri = 'models/face'
  step('Loading face detector', 15)
  await faceapi.nets.tinyFaceDetector.loadFromUri(faceUri)
  await faceapi.nets.ssdMobilenetv1.loadFromUri(faceUri)
  step('Loading facial landmark model', 35)
  await faceapi.nets.faceLandmark68Net.loadFromUri(faceUri)
  step('Loading face recognition model', 50)
  await faceapi.nets.faceRecognitionNet.loadFromUri(faceUri)

  step('Loading object detector', 60)
  const detector = await cocoSsd.load({ base: 'mobilenet_v2', modelUrl: asset('models/coco-ssd/model.json') })

  step('Loading phone and person detector', 72)
  let scene: SceneDetector | null = null
  try {
    scene = await SceneDetector.create()
  } catch (err) {
    console.warn('[proctor] scene detector unavailable, falling back to COCO-SSD', err)
  }

  // Warm up: the first inference compiles GPU shaders and is slow.
  step('Optimising models', 85)
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 240
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#888'
  ctx.fillRect(0, 0, 320, 240)
  await faceapi.detectAllFaces(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 320 })).withFaceLandmarks()
  await detector.detect(canvas, 5, 0.5)
  await scene?.detect(canvas)

  step('Ready', 100)
  return { detector, scene, backend }
}
