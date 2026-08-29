import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { loadServerConfig } from './server/config.js'
import { handlePdfFile } from './server/files.js'

function installMiddleware(server: ViteDevServer | PreviewServer) {
  const configPromise = loadServerConfig()
  server.middlewares.use(async (req, res, next) => {
    if (await handlePdfFile(req, res, await configPromise)) return
    next()
  })
}

export function serveLocalFiles(): Plugin {
  return {
    name: 'serve-local-files',
    configureServer: installMiddleware,
    configurePreviewServer: installMiddleware,
  }
}
