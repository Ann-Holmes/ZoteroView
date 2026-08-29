import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { createAnnotationService } from './server/annotations.js'
import { loadServerConfig } from './server/config.js'

function installMiddleware(server: ViteDevServer | PreviewServer) {
  const servicePromise = loadServerConfig().then(createAnnotationService)
  server.middlewares.use(async (req, res, next) => {
    const service = await servicePromise
    if (await service(req, res, { author: 'local-development', expectedOrigin: null })) return
    next()
  })
}

export function annotationStore(): Plugin {
  return {
    name: 'annotation-store',
    configureServer: installMiddleware,
    configurePreviewServer: installMiddleware,
  }
}
