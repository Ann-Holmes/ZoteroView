/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { serveLocalFiles } from './vite-plugin-serve-local-files'
import { annotationStore } from './vite-plugin-annotation-store'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), serveLocalFiles(), annotationStore()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:23119',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            proxyReq.setHeader('Zotero-Allowed-Request', 'true')
          })
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: './src/test-setup.ts',
  },
})
