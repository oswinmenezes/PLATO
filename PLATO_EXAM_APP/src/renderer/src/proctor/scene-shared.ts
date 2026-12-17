// Types and helpers shared by the scene detector and its worker.

export interface Hit {
  /** Normalised box (0–1) in the unmirrored camera frame. */
  x: number
  y: number
  w: number
  h: number
  score: number
}

export type SceneWorkerRequest = { type: 'init'; base: string } | { type: 'detect'; id: number; frame: ImageBitmap }

export type SceneWorkerResponse =
  | { type: 'ready'; delegate: 'GPU' | 'CPU' }
  | { type: 'error'; message: string }
  | { type: 'result'; id: number; phones: Hit[]; people: Hit[]; ms: number }

function iou(a: Hit, b: Hit) {
  const x1 = Math.max(a.x, b.x)
  const y1 = Math.max(a.y, b.y)
  const x2 = Math.min(a.x + a.w, b.x + b.w)
  const y2 = Math.min(a.y + a.h, b.y + b.h)
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1)
  return inter / (a.w * a.h + b.w * b.h - inter || 1)
}

/**
 * Removes duplicate boxes, keeping the strongest. Boxes smaller than `minArea` or larger than
 * `maxArea` (fractions of the frame), or thinner than 1 % of it, are treated as noise.
 */
export function mergeHits(
  hits: Hit[],
  { overlap = 0.35, minArea = 0, maxArea = 0.8 }: { overlap?: number; minArea?: number; maxArea?: number } = {}
): Hit[] {
  const kept: Hit[] = []
  for (const h of [...hits].sort((a, b) => b.score - a.score)) {
    const area = h.w * h.h
    if (area > maxArea || area < minArea || h.w < 0.01 || h.h < 0.01) continue
    if (!kept.some((k) => iou(k, h) > overlap)) kept.push(h)
  }
  return kept
}
