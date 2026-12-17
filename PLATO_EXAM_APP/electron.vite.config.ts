import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const site = new URL(process.env.PLATO_SITE_URL || 'http://localhost:3000')
if (site.protocol !== 'https:' && !['localhost','127.0.0.1'].includes(site.hostname)) {
  throw new Error('PLATO_SITE_URL requires HTTPS outside local development')
}

export default defineConfig({
  main: {
    define: { __PLATO_SITE__: JSON.stringify(site.origin) },
    resolve: { alias: { '@shared': resolve('src/shared') } }
  },
  preload: {
    resolve: { alias: { '@shared': resolve('src/shared') } }
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src'),
        '@shared': resolve('src/shared'),
        // ONNX Runtime build without the embedded runtime: its glue and WebAssembly are served
        // from models/ort (see scripts/fetch-models.mjs), so CPU threads start from ORT's own file.
        'onnxruntime-web/webgpu': resolve('node_modules/onnxruntime-web/dist/ort.webgpu.min.mjs')
      }
    },
    plugins: [react(), tailwindcss()],
    worker: { format: 'es' },
    // Same cross-origin isolation as the packaged app:// protocol (multi-threaded CPU fallback).
    server: {
      headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }
    },
    optimizeDeps: {
      include: ['@tensorflow/tfjs', '@tensorflow-models/coco-ssd', '@vladmandic/face-api/dist/face-api.esm-nobundle.js'],
      // ONNX Runtime loads its WebAssembly glue at runtime; pre-bundling breaks those paths.
      exclude: ['onnxruntime-web']
    }
  }
})
