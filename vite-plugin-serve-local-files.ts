import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'

/**
 * Serves local files referenced by Zotero in both Vite dev and preview servers.
 *
 * Zotero returns file:/// URLs. This endpoint accepts those paths, converts
 * Windows paths to WSL paths, and streams the file to the browser.
 */
async function localFileMiddleware(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  if (!url.pathname.startsWith('/local-file')) {
    next()
    return
  }

  try {
    const rawPath = url.searchParams.get('path')
    let filePath: string

    if (rawPath) {
      if (rawPath.startsWith('file:///')) {
        filePath = decodeURIComponent(rawPath.slice(8))
      } else {
        filePath = decodeURIComponent(rawPath)
      }
      const driveMatch = filePath.match(/^([A-Z]):[\\/]/i)
      if (driveMatch) {
        filePath =
          '/mnt/'
          + driveMatch[1].toLowerCase()
          + filePath.slice(2).replace(/\\/g, '/')
      }
    } else {
      filePath = decodeURIComponent(url.pathname.replace(/^\/local-file/, ''))
    }

    const resolved = path.resolve(filePath)
    const stat = await fs.promises.stat(resolved)

    if (!stat.isFile()) {
      res.statusCode = 404
      res.end('Not a file')
      return
    }

    const ext = path.extname(resolved).toLowerCase()
    const mimeTypes: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.html': 'text/html',
      '.htm': 'text/html',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
    }
    const contentType = mimeTypes[ext] || 'application/octet-stream'

    res.setHeader('Content-Type', contentType)
    res.setHeader('Content-Length', stat.size)
    res.setHeader('Cache-Control', 'public, max-age=3600')
    fs.createReadStream(resolved).pipe(res)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      res.statusCode = 404
      res.end('File not found')
    } else {
      console.error('serveLocalFiles error:', error)
      res.statusCode = 500
      res.end('Internal server error')
    }
  }
}

function installMiddleware(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(localFileMiddleware)
}

export function serveLocalFiles(): Plugin {
  return {
    name: 'serve-local-files',
    configureServer: installMiddleware,
    configurePreviewServer: installMiddleware,
  }
}
