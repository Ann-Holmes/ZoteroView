/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { serveLocalFiles } from './vite-plugin-serve-local-files'
import { annotationStore } from './vite-plugin-annotation-store'
import { secureZoteroApi } from './vite-plugin-secure-api'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), secureZoteroApi(), serveLocalFiles(), annotationStore()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '127.0.0.1',
    allowedHosts: ['localhost'],
  },
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: './src/test-setup.ts',
  },
})
