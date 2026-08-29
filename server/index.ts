import { createHash, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAnnotationService } from './annotations.js'
import { handleZoteroApi } from './api.js'
import { loadServerConfig } from './config.js'
import { handlePdfFile } from './files.js'

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost'])
const DYNAMIC_REQUEST_LIMIT = 300
const WRITE_REQUEST_LIMIT = 60
const RATE_WINDOW_MS = 60_000

interface RateEntry {
  count: number
  resetAt: number
}

function secureEqual(left: string, right: string) {
  const leftHash = createHash('sha256').update(left).digest()
  const rightHash = createHash('sha256').update(right).digest()
  return timingSafeEqual(leftHash, rightHash)
}

function clientIdentity(req: http.IncomingMessage) {
  const forwarded = req.headers['x-forwarded-for']
  const address = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]
  return (address || req.socket.remoteAddress || 'unknown').trim().slice(0, 128)
}

function authenticatedUser(req: http.IncomingMessage) {
  const header = req.headers['x-authenticated-user']
  const value = Array.isArray(header) ? header[0] : header
  return value && /^[A-Za-z0-9_.@-]{1,128}$/.test(value) ? value : 'authenticated-user'
}

function securityHeaders(res: http.ServerResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:",
  )
}

function sendJson(res: http.ServerResponse, status: number, value: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(value))
}

function mimeType(filename: string) {
  const extension = path.extname(filename).toLowerCase()
  return ({
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.woff2': 'font/woff2',
    '.ico': 'image/x-icon',
  } as Record<string, string>)[extension] || 'application/octet-stream'
}

async function serveStatic(req: http.IncomingMessage, res: http.ServerResponse, distRoot: string) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    sendJson(res, 405, { error: 'Method not allowed' })
    return
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  let pathname: string
  try {
    pathname = decodeURIComponent(url.pathname)
  } catch {
    sendJson(res, 400, { error: 'Invalid path' })
    return
  }
  if (pathname.split('/').some((segment) => segment.startsWith('.'))) {
    sendJson(res, 404, { error: 'Not found' })
    return
  }

  const requested = path.resolve(distRoot, `.${pathname}`)
  const relative = path.relative(distRoot, requested)
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    sendJson(res, 404, { error: 'Not found' })
    return
  }

  let filename = requested
  try {
    if (!(await fs.promises.stat(filename)).isFile()) filename = path.join(distRoot, 'index.html')
  } catch {
    filename = path.join(distRoot, 'index.html')
  }

  try {
    const stat = await fs.promises.stat(filename)
    res.statusCode = 200
    res.setHeader('Content-Type', mimeType(filename))
    res.setHeader('Content-Length', stat.size)
    res.setHeader(
      'Cache-Control',
      filename.includes(`${path.sep}assets${path.sep}`)
        ? 'public, max-age=31536000, immutable'
        : 'no-cache, no-store, must-revalidate',
    )
    if (req.method === 'HEAD') res.end()
    else fs.createReadStream(filename).pipe(res)
  } catch {
    sendJson(res, 404, { error: 'Not found' })
  }
}

async function main() {
  const config = await loadServerConfig()
  if (!LOOPBACK_HOSTS.has(config.host)) throw new Error('Production server host must be a loopback address')
  if (config.allowedPdfRoots.length === 0) throw new Error('At least one allowedPdfRoots entry is required')
  for (const root of config.allowedPdfRoots) {
    const stat = await fs.promises.stat(root).catch(() => null)
    if (!stat?.isDirectory()) throw new Error(`PDF storage root is not a directory: ${root}`)
  }
  let parsedOrigin: URL
  try {
    parsedOrigin = new URL(config.publicOrigin || '')
  } catch {
    throw new Error('publicOrigin must be a valid HTTPS origin')
  }
  if (parsedOrigin.protocol !== 'https:' || parsedOrigin.origin !== config.publicOrigin) {
    throw new Error('publicOrigin must be an HTTPS origin without a path')
  }
  if (!config.proxyToken || config.proxyToken.length < 32) throw new Error('proxyToken must contain at least 32 characters')

  const distRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
  const annotationService = createAnnotationService(config)
  const dynamicRates = new Map<string, RateEntry>()
  const writeRates = new Map<string, RateEntry>()
  let lastRateCleanup = Date.now()

  function checkRateLimit(map: Map<string, RateEntry>, identity: string, limit: number) {
    const now = Date.now()
    if (now - lastRateCleanup >= RATE_WINDOW_MS) {
      for (const [key, entry] of dynamicRates) {
        if (entry.resetAt <= now) dynamicRates.delete(key)
      }
      for (const [key, entry] of writeRates) {
        if (entry.resetAt <= now) writeRates.delete(key)
      }
      lastRateCleanup = now
    }
    const current = map.get(identity)
    if (!current && map.size >= 10_000) return false
    if (!current || current.resetAt <= now) {
      map.set(identity, { count: 1, resetAt: now + RATE_WINDOW_MS })
      return true
    }
    current.count += 1
    return current.count <= limit
  }

  const server = http.createServer(async (req, res) => {
    securityHeaders(res)
    const suppliedToken = req.headers['x-zotero-view-token']
    if (typeof suppliedToken !== 'string' || !secureEqual(suppliedToken, config.proxyToken!)) {
      sendJson(res, 401, { error: 'Unauthorized proxy' })
      return
    }

    const identity = clientIdentity(req)
    const pathname = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`).pathname
    const isDynamic = pathname.startsWith('/api/') || pathname.startsWith('/files/') || pathname.startsWith('/annotations')
    if (isDynamic && !checkRateLimit(dynamicRates, identity, DYNAMIC_REQUEST_LIMIT)) {
      res.setHeader('Retry-After', '60')
      sendJson(res, 429, { error: 'Too many requests' })
      return
    }
    if (
      pathname.startsWith('/annotations')
      && req.method !== 'GET'
      && !checkRateLimit(writeRates, identity, WRITE_REQUEST_LIMIT)
    ) {
      res.setHeader('Retry-After', '60')
      sendJson(res, 429, { error: 'Too many annotation writes' })
      return
    }

    try {
      if (await handleZoteroApi(req, res, config)) return
      if (await handlePdfFile(req, res, config)) return
      if (await annotationService(req, res, {
        author: authenticatedUser(req),
        expectedOrigin: config.publicOrigin,
      })) return
      await serveStatic(req, res, distRoot)
    } catch (error) {
      console.error('request error:', error)
      if (!res.headersSent) sendJson(res, 500, { error: 'Internal server error' })
      else res.destroy()
    }
  })

  server.requestTimeout = 30_000
  server.headersTimeout = 10_000
  server.keepAliveTimeout = 5_000
  server.maxRequestsPerSocket = 1_000
  server.listen(config.port, config.host, () => {
    console.log(`Zotero View production server listening on http://${config.host}:${config.port}`)
  })
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
