import fs from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { ServerConfig } from './config.js'
import { HttpError } from './http-error.js'
import { resolvePdfAttachment } from './zotero.js'

function safeHeaderFilename(filename: string) {
  const ascii = filename.replace(/[^\x20-\x7e]|["\\]/g, '_')
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  )
  return `filename="${ascii}"; filename*=UTF-8''${encoded}`
}

function parseRange(header: string | undefined, size: number) {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/)
  if (!match) return null
  if (!match[1] && !match[2]) throw new HttpError(416, 'Invalid range')
  let start: number
  let end: number
  if (!match[1]) {
    const suffixLength = Number(match[2])
    if (!Number.isInteger(suffixLength) || suffixLength < 1) throw new HttpError(416, 'Invalid range')
    start = Math.max(0, size - suffixLength)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Number(match[2]) : size - 1
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end >= size) {
    throw new HttpError(416, 'Invalid range')
  }
  return { start, end }
}

function sendError(res: ServerResponse, error: unknown) {
  const status = error instanceof HttpError ? error.status : 500
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ error: status === 500 ? 'Unable to serve PDF' : (error as Error).message }))
}

export async function handlePdfFile(
  req: IncomingMessage,
  res: ServerResponse,
  config: ServerConfig,
) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  const match = url.pathname.match(/^\/files\/([A-Z0-9]{8})$/i)
  if (!match) return false

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    sendError(res, new HttpError(405, 'Method not allowed'))
    return true
  }

  try {
    const pdf = await resolvePdfAttachment(match[1], config)
    const range = parseRange(req.headers.range, pdf.size)
    const start = range?.start ?? 0
    const end = range?.end ?? pdf.size - 1

    res.statusCode = range ? 206 : 200
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Accept-Ranges', 'bytes')
    res.setHeader('Content-Length', end - start + 1)
    res.setHeader('Content-Disposition', `inline; ${safeHeaderFilename(pdf.filename)}`)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'private, max-age=300')
    if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${pdf.size}`)
    if (req.method === 'HEAD') {
      res.end()
      return true
    }
    fs.createReadStream(pdf.path, { start, end }).pipe(res)
  } catch (error) {
    sendError(res, error)
  }
  return true
}
