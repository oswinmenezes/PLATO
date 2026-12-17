import { faceapi } from './models'

export interface HeadPose {
  /** Horizontal nose offset within the jaw line, 0 when facing the camera. */
  yaw: number
  /** Vertical nose position between the eyes and the chin. */
  pitch: number
}

type Point = { x: number; y: number }

export function headPose(landmarks: { positions: Point[] }): HeadPose {
  const p = landmarks.positions
  const jawL = p[0]
  const jawR = p[16]
  const nose = p[30]
  const chin = p[8]
  let eyeY = 0
  for (let i = 36; i <= 47; i++) eyeY += p[i].y
  eyeY /= 12
  const width = jawR.x - jawL.x || 1
  const height = chin.y - eyeY || 1
  return {
    yaw: (nose.x - jawL.x) / width - 0.5,
    pitch: (nose.y - eyeY) / height
  }
}

export const euclidean = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let s = 0
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i]
    s += d * d
  }
  return Math.sqrt(s)
}

export function averageDescriptor(list: Float32Array[]): Float32Array {
  const out = new Float32Array(128)
  for (const d of list) for (let i = 0; i < 128; i++) out[i] += d[i] / list.length
  return out
}

/** Captures a JPEG still from the video, mirrored like the on-screen preview. */
export function captureFrame(video: HTMLVideoElement, width = 192, quality = 0.7): string {
  const ratio = video.videoHeight / video.videoWidth || 0.75
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.round(width * ratio)
  const ctx = canvas.getContext('2d')!
  ctx.translate(canvas.width, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

export interface Enrollment {
  descriptor: Float32Array
  baseline: HeadPose
  photo: string
}

export class EnrollmentError extends Error {}

/**
 * Captures several high-accuracy samples of the candidate's face and averages
 * them into a reference descriptor used for continuous identity verification.
 */
export async function enrollFace(
  video: HTMLVideoElement,
  onProgress?: (pct: number) => void,
  samples = 6
): Promise<Enrollment> {
  const options = new faceapi.SsdMobilenetv1Options({ minConfidence: 0.6 })
  const descriptors: Float32Array[] = []
  const poses: HeadPose[] = []
  let attempts = 0

  while (descriptors.length < samples) {
    if (++attempts > samples * 4) {
      throw new EnrollmentError('We could not get a clear view of your face. Improve the lighting and look straight at the camera.')
    }
    const results = await faceapi.detectAllFaces(video, options).withFaceLandmarks().withFaceDescriptors()
    if (results.length > 1) throw new EnrollmentError('More than one person is visible. Only the candidate may be in frame.')
    if (results.length === 1) {
      const r = results[0]
      const box = r.detection.relativeBox
      if (box.width < 0.18) {
        throw new EnrollmentError('You are too far from the camera. Move closer so your face fills the guide.')
      }
      descriptors.push(r.descriptor)
      poses.push(headPose(r.landmarks))
      onProgress?.(descriptors.length / samples)
    }
    await new Promise((r) => setTimeout(r, 180))
  }

  // Reject the enrollment if the samples disagree (e.g. two people swapping).
  const descriptor = averageDescriptor(descriptors)
  if (descriptors.some((d) => euclidean(d, descriptor) > 0.45)) {
    throw new EnrollmentError('Your face moved too much during capture. Hold still and try again.')
  }

  const baseline: HeadPose = {
    yaw: poses.reduce((s, p) => s + p.yaw, 0) / poses.length,
    pitch: poses.reduce((s, p) => s + p.pitch, 0) / poses.length
  }
  if (Math.abs(baseline.yaw) > 0.15) {
    throw new EnrollmentError('Please face the camera directly while your photo is taken.')
  }

  return { descriptor, baseline, photo: captureFrame(video, 320, 0.85) }
}
