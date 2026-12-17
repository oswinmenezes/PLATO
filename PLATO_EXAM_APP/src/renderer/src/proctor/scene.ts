// Scene detection: mobile phones and people.
//
// A D-FINE-S detector (see scene.worker.ts) scans each frame in a Web Worker so
// the exam UI never stutters. It recognises phones from the front, back and
// side, tilted, in a hand, at the ear or lying on a desk, and people whose face
// is not visible (seen from behind, side-on, partly out of frame). COCO-SSD is
// only used if this detector cannot start (see monitor.ts).
import type { Hit, SceneWorkerRequest, SceneWorkerResponse } from './scene-shared'

export type { Hit } from './scene-shared'
export { mergeHits } from './scene-shared'

type Source = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement

export interface SceneScan {
  phones: Hit[]
  people: Hit[]
  ms: number
}

export class SceneDetector {
  private nextId = 1
  private pending = new Map<number, (r: SceneScan) => void>()

  private constructor(
    private worker: Worker,
    readonly delegate: 'GPU' | 'CPU'
  ) {
    worker.onmessage = (e: MessageEvent<SceneWorkerResponse>) => {
      const msg = e.data
      if (msg.type !== 'result') return
      this.pending.get(msg.id)?.({ phones: msg.phones, people: msg.people, ms: msg.ms })
      this.pending.delete(msg.id)
    }
  }

  static create(): Promise<SceneDetector> {
    const worker = new Worker(new URL('./scene.worker.ts', import.meta.url), { type: 'module' })
    return new Promise((resolve, reject) => {
      worker.onerror = (e) => reject(new Error(e.message || 'Scene detector worker failed to start'))
      worker.onmessage = (e: MessageEvent<SceneWorkerResponse>) => {
        if (e.data.type === 'ready') resolve(new SceneDetector(worker, e.data.delegate))
        else if (e.data.type === 'error') reject(new Error(e.data.message))
      }
      const base = new URL('models/', window.location.href).toString()
      worker.postMessage({ type: 'init', base } satisfies SceneWorkerRequest)
    })
  }

  /** Scans one frame. Boxes are in normalised frame coordinates. */
  async detect(source: Source): Promise<SceneScan> {
    const frame = await createImageBitmap(source)
    const id = this.nextId++
    return new Promise((resolve) => {
      this.pending.set(id, resolve)
      this.worker.postMessage({ type: 'detect', id, frame } satisfies SceneWorkerRequest, [frame])
    })
  }

  close() {
    this.worker.terminate()
  }
}
