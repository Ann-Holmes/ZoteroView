import type { IncomingMessage, ServerResponse } from 'node:http'
import type { ServerConfig } from './config.js'
import { HttpError } from './http-error.js'
import { isZoteroItemKey } from './zotero.js'

const ZOTERO_BASE_URL = 'http://127.0.0.1:23119'

type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function hasOnlyQueryParameters(url: URL, allowed: Set<string>) {
  for (const key of url.searchParams.keys()) {
    if (!allowed.has(key) || url.searchParams.getAll(key).length !== 1) return false
  }
  const format = url.searchParams.get('format')
  if (format !== null && format !== 'json') return false
  const limit = url.searchParams.get('limit')
  if (limit !== null && (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > 100)) return false
  const start = url.searchParams.get('start')
  if (start !== null && (!/^\d+$/.test(start) || Number(start) > 1_000_000)) return false
  return true
}

export function isAllowedZoteroApiUrl(url: URL, userId: string) {
  const segments = url.pathname.split('/').filter(Boolean)
  if (segments[0] !== 'api') return false

  if (
    segments.length === 2
    && (segments[1] === 'itemTypes' || segments[1] === 'itemFields')
  ) {
    return hasOnlyQueryParameters(url, new Set(['format']))
  }

  if (segments[1] !== 'users' || segments[2] !== userId) return false
  const rest = segments.slice(3)

  if (rest.length === 2 && rest[0] === 'collections' && rest[1] === 'top') {
    return hasOnlyQueryParameters(url, new Set(['format']))
  }
  if (
    rest.length === 3
    && rest[0] === 'collections'
    && isZoteroItemKey(rest[1])
    && rest[2] === 'collections'
  ) {
    return hasOnlyQueryParameters(url, new Set(['format']))
  }
  if (
    rest.length === 4
    && rest[0] === 'collections'
    && isZoteroItemKey(rest[1])
    && rest[2] === 'items'
    && rest[3] === 'top'
  ) {
    return hasOnlyQueryParameters(url, new Set(['format', 'limit', 'start']))
  }
  if (rest.length === 2 && rest[0] === 'items' && rest[1] === 'top') {
    return hasOnlyQueryParameters(url, new Set(['format', 'limit', 'start']))
  }
  if (rest.length === 2 && rest[0] === 'items' && isZoteroItemKey(rest[1])) {
    return hasOnlyQueryParameters(url, new Set(['format']))
  }
  if (
    rest.length === 3
    && rest[0] === 'items'
    && isZoteroItemKey(rest[1])
    && rest[2] === 'children'
  ) {
    return hasOnlyQueryParameters(url, new Set(['format']))
  }
  return false
}

export function redactLocalFilePaths(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactLocalFilePaths)
  if (!isObject(value)) return value

  const output: JsonObject = {}
  for (const [key, child] of Object.entries(value)) {
    if (key === 'path') continue
    output[key] = redactLocalFilePaths(child)
  }

  const key = typeof value.key === 'string' ? value.key : null
  const data = isObject(output.data) ? output.data : null
  const links = isObject(output.links) ? output.links : null
  const enclosure = links && isObject(links.enclosure) ? links.enclosure : null
  if (enclosure && typeof enclosure.href === 'string' && enclosure.href.startsWith('file:')) {
    if (key && isZoteroItemKey(key) && data?.contentType === 'application/pdf') {
      enclosure.href = `/files/${key}`
    } else {
      delete enclosure.href
    }
  }
  return output
}

function sendError(res: ServerResponse, error: unknown) {
  const status = error instanceof HttpError ? error.status : 502
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ error: status === 502 ? 'Unable to reach Zotero' : error instanceof Error ? error.message : 'Request failed' }))
}

export async function handleZoteroApi(
  req: IncomingMessage,
  res: ServerResponse,
  config: ServerConfig,
) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  if (!url.pathname.startsWith('/api/')) return false

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    sendError(res, new HttpError(405, 'Method not allowed'))
    return true
  }
  if (!isAllowedZoteroApiUrl(url, config.userId)) {
    sendError(res, new HttpError(404, 'API endpoint not allowed'))
    return true
  }

  try {
    const upstream = await fetch(`${ZOTERO_BASE_URL}${url.pathname}${url.search}`, {
      method: 'GET',
      headers: {
        Host: 'localhost:23119',
        'Zotero-Allowed-Request': 'true',
        'Zotero-API-Version': '3',
      },
    })
    if (!upstream.ok) throw new HttpError(upstream.status, `Zotero API returned ${upstream.status}`)
    const safeBody = redactLocalFilePaths(await upstream.json())
    const body = JSON.stringify(safeBody)

    res.statusCode = upstream.status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'private, no-cache')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const totalResults = upstream.headers.get('total-results')
    if (totalResults && /^\d+$/.test(totalResults)) res.setHeader('Total-Results', totalResults)
    if (req.method === 'HEAD') res.end()
    else res.end(body)
  } catch (error) {
    sendError(res, error)
  }
  return true
}
