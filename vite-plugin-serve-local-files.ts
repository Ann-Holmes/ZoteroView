import fs from 'fs'
import path from 'path'
import type { Plugin } from 'vite'

/**
 * Vite dev server plugin that serves local files referenced by Zotero.
 *
 * Zotero Local API returns file paths in links.enclosure.href as file:/// URLs
 * (e.g. file:///C:/Users/.../storage/{key}/{filename}).
 *
 * This plugin accepts those paths, converts Windows → WSL paths, and serves the file.
 *
 * Endpoint: GET /local-file?path=<file:/// URL or absolute path>
 */
export function serveLocalFiles(): Plugin {
  return {
    name: 'serve-local-files',
    configureServer(server) {
      server.middlewares.use('/local-file', async (req, res) => {
        try {
          const url = new URL(req.url || '/', `http://${req.headers.host}`)

          // Support both formats:
          //   /local-file?path=file:///C:/Users/...  (legacy query param)
          //   /local-file/mnt/c/Users/...            (new path-based)
          const rawPath = url.searchParams.get('path')
          let filePath: string

          if (rawPath) {
            // Legacy query param format
            if (rawPath.startsWith('file:///')) {
              filePath = decodeURIComponent(rawPath.slice(8))
            } else {
              filePath = decodeURIComponent(rawPath)
            }
            const driveMatch = filePath.match(/^([A-Z]):[\\/]/i)
            if (driveMatch) {
              filePath =
                '/mnt/' +
                driveMatch[1].toLowerCase() +
                filePath.slice(2).replace(/\\/g, '/')
            }
          } else {
            // Path-based format: /local-file/mnt/c/Users/...
            filePath = decodeURIComponent(url.pathname.replace(/^\/local-file/, ''))
          }

          // Resolve to absolute path and verify it exists
          const resolved = path.resolve(filePath)
          const stat = await fs.promises.stat(resolved)

          if (!stat.isFile()) {
            res.statusCode = 404
            res.end('Not a file')
            return
          }

          // Detect content type from extension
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
        } catch (err) {
          if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
            res.statusCode = 404
            res.end('File not found')
          } else {
            console.error('serveLocalFiles error:', err)
            res.statusCode = 500
            res.end('Internal server error')
          }
        }
      })
    },
  }
}
