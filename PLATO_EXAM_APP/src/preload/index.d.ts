import type { PlatoApi } from '../shared/types'

declare global {
  interface Window {
    plato: PlatoApi
  }
}

export {}
