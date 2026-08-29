import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { handleZoteroApi } from './server/api.js'
import { loadServerConfig } from './server/config.js'

function installMiddleware(server: ViteDevServer | PreviewServer) {
  const configPromise = loadServerConfig()
  server.middlewares.use(async (req, res, next) => {
    if (await handleZoteroApi(req, res, await configPromise)) return
    next()
  })
}

export function secureZoteroApi(): Plugin {
  return {
    name: 'secure-zotero-api',
    configureServer: installMiddleware,
    configurePreviewServer: installMiddleware,
  }
}
