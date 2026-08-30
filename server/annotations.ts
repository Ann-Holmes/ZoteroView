import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { ServerConfig } from './config.js'
import { HttpError } from './http-error.js'
import { isZoteroItemKey } from './zotero.js'

interface StoredRect {
  x: number
  y: number
  width: number
  height: number
}

interface StoredAnnotation {
  id: string
  itemKey: string
  pageNumber: number
  type: 'highlight' | 'underline' | 'comment'
  color?: 'yellow' | 'red' | 'green' | 'blue' | 'purple'
  rects: StoredRect[]
  selectedText: string
  comment?: string
  author?: string
  createdAt: string
}

interface AnnotationStoreData {
  version: 1
  annotations: StoredAnnotation[]
}

export interface AnnotationRequestContext {
  author: string
  expectedOrigin: string | null
}

const MAX_BODY_BYTES = 64 * 1024
const MAX_STORE_BYTES = 25 * 1024 * 1024
const MAX_ANNOTATIONS = 25_000
const MAX_ITEM_ANNOTATIONS = 2_000
const MAX_RECTS = 100
const ANNOTATION_COLORS = new Set(['yellow', 'red', 'green', 'blue', 'purple'])

function sendJson(res: ServerResponse, status: number, value: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(value))
}

function sendError(res: ServerResponse, error: unknown) {
  const status = error instanceof HttpError ? error.status : 500
  sendJson(res, status, {
    error: status === 500 ? 'Unable to persist annotation' : error instanceof Error ? error.message : 'Request failed',
  })
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const declaredLength = Number(req.headers['content-length'] || 0)
  if (declaredLength > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large')

  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large')
    chunks.push(buffer)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON')
  }
}

function isValidRect(value: unknown): value is StoredRect {
  if (!value || typeof value !== 'object') return false
  const rect = value as Record<string, unknown>
  const values = ['x', 'y', 'width', 'height'].map((key) => rect[key])
  if (!values.every((entry) => typeof entry === 'number' && Number.isFinite(entry))) return false
  const [x, y, width, height] = values as number[]
  return x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= 1.001 && y + height <= 1.001
}

export function validateNewAnnotation(value: unknown): Omit<StoredAnnotation, 'id' | 'createdAt' | 'author'> {
  if (!value || typeof value !== 'object') throw new HttpError(400, 'Invalid annotation')
  const annotation = value as Record<string, unknown>
  const type = annotation.type
  const rects = annotation.rects
  const selectedText = annotation.selectedText
  const comment = annotation.comment
  const color = annotation.color

  if (typeof annotation.itemKey !== 'string' || !isZoteroItemKey(annotation.itemKey)) {
    throw new HttpError(400, 'Invalid item key')
  }
  if (
    typeof annotation.pageNumber !== 'number'
    || !Number.isInteger(annotation.pageNumber)
    || annotation.pageNumber < 1
    || annotation.pageNumber > 100_000
  ) {
    throw new HttpError(400, 'Invalid page number')
  }
  if (type !== 'highlight' && type !== 'underline' && type !== 'comment') {
    throw new HttpError(400, 'Invalid annotation type')
  }
  if (!Array.isArray(rects) || rects.length < 1 || rects.length > MAX_RECTS || !rects.every(isValidRect)) {
    throw new HttpError(400, 'Invalid annotation rectangles')
  }
  if (typeof selectedText !== 'string' || selectedText.length > 10_000) {
    throw new HttpError(400, 'Selected text is too long')
  }
  if (type === 'comment' && (typeof comment !== 'string' || comment.trim().length < 1)) {
    throw new HttpError(400, 'A comment is required')
  }
  if (comment !== undefined && (typeof comment !== 'string' || comment.length > 10_000)) {
    throw new HttpError(400, 'Comment is too long')
  }
  if (color !== undefined && (typeof color !== 'string' || !ANNOTATION_COLORS.has(color))) {
    throw new HttpError(400, 'Invalid annotation color')
  }

  return {
    itemKey: annotation.itemKey,
    pageNumber: annotation.pageNumber,
    type,
    rects,
    selectedText,
    color: (color || (type === 'comment' ? 'blue' : 'yellow')) as StoredAnnotation['color'],
    ...(comment === undefined ? {} : { comment }),
  }
}

export function validateAnnotationUpdate(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'Invalid annotation update')
  }
  const update = value as Record<string, unknown>
  if (Object.keys(update).some((key) => key !== 'comment' && key !== 'color')) {
    throw new HttpError(400, 'Invalid annotation update')
  }
  if (update.comment !== undefined && (typeof update.comment !== 'string' || update.comment.length > 10_000)) {
    throw new HttpError(400, 'Comment is too long')
  }
  if (update.color !== undefined && (typeof update.color !== 'string' || !ANNOTATION_COLORS.has(update.color))) {
    throw new HttpError(400, 'Invalid annotation color')
  }
  if (update.comment === undefined && update.color === undefined) {
    throw new HttpError(400, 'Annotation update is empty')
  }
  return update as Pick<StoredAnnotation, 'comment' | 'color'>
}

function requireExpectedOrigin(req: IncomingMessage, expectedOrigin: string | null) {
  if (!expectedOrigin) return
  if (req.headers.origin !== expectedOrigin) throw new HttpError(403, 'Origin not allowed')
}

export function createAnnotationService(config: ServerConfig) {
  let writeQueue: Promise<unknown> = Promise.resolve()

  async function readStore(): Promise<AnnotationStoreData> {
    try {
      const store = JSON.parse(await fs.promises.readFile(config.dataFile, 'utf8')) as AnnotationStoreData
      if (store.version !== 1 || !Array.isArray(store.annotations)) throw new Error('Invalid annotation store')
      return store
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, annotations: [] }
      throw error
    }
  }

  async function writeStore(store: AnnotationStoreData) {
    const directory = path.dirname(config.dataFile)
    await fs.promises.mkdir(directory, { recursive: true, mode: 0o700 })
    const temporaryFile = `${config.dataFile}.${process.pid}.${randomUUID()}.tmp`
    const serialized = `${JSON.stringify(store, null, 2)}\n`
    if (Buffer.byteLength(serialized) > MAX_STORE_BYTES) throw new HttpError(507, 'Annotation store is full')
    await fs.promises.writeFile(temporaryFile, serialized, {
      encoding: 'utf8',
      mode: 0o600,
    })
    await fs.promises.rename(temporaryFile, config.dataFile)
    await fs.promises.chmod(config.dataFile, 0o600)
  }

  function mutateStore<T>(mutation: (store: AnnotationStoreData) => T | Promise<T>): Promise<T> {
    const operation = writeQueue.then(async () => {
      const store = await readStore()
      const result = await mutation(store)
      await writeStore(store)
      return result
    })
    writeQueue = operation.catch(() => undefined)
    return operation
  }

  return async function handleAnnotations(
    req: IncomingMessage,
    res: ServerResponse,
    context: AnnotationRequestContext,
  ) {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    if (url.pathname !== '/annotations' && !url.pathname.startsWith('/annotations/')) return false

    try {
      if (req.method === 'GET' && url.pathname === '/annotations') {
        const itemKey = url.searchParams.get('itemKey')
        if (!itemKey || !isZoteroItemKey(itemKey) || [...url.searchParams.keys()].some((key) => key !== 'itemKey')) {
          throw new HttpError(400, 'A valid itemKey is required')
        }
        await writeQueue
        const store = await readStore()
        sendJson(
          res,
          200,
          store.annotations
            .filter((annotation) => annotation.itemKey === itemKey)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        )
        return true
      }

      if (req.method === 'POST' && url.pathname === '/annotations') {
        requireExpectedOrigin(req, context.expectedOrigin)
        const input = validateNewAnnotation(await readJsonBody(req))
        const annotation: StoredAnnotation = {
          ...input,
          id: randomUUID(),
          author: context.author,
          createdAt: new Date().toISOString(),
        }
        await mutateStore((store) => {
          if (store.annotations.length >= MAX_ANNOTATIONS) throw new HttpError(507, 'Annotation store is full')
          const itemCount = store.annotations.filter(({ itemKey }) => itemKey === annotation.itemKey).length
          if (itemCount >= MAX_ITEM_ANNOTATIONS) throw new HttpError(507, 'This item has too many annotations')
          store.annotations.push(annotation)
        })
        sendJson(res, 201, annotation)
        return true
      }

      const deleteMatch = url.pathname.match(/^\/annotations\/([0-9a-f-]{36})$/i)
      if (req.method === 'PATCH' && deleteMatch) {
        requireExpectedOrigin(req, context.expectedOrigin)
        const update = validateAnnotationUpdate(await readJsonBody(req))
        const annotation = await mutateStore((store) => {
          const existing = store.annotations.find(({ id }) => id === deleteMatch[1])
          if (!existing) throw new HttpError(404, 'Annotation not found')
          if (existing.author && existing.author !== context.author) {
            throw new HttpError(403, 'Only the annotation author can edit it')
          }
          if (existing.type === 'comment' && update.comment !== undefined && !update.comment.trim()) {
            throw new HttpError(400, 'A comment is required')
          }
          if (update.comment !== undefined) existing.comment = update.comment
          if (update.color !== undefined) existing.color = update.color
          return existing
        })
        sendJson(res, 200, annotation)
        return true
      }

      if (req.method === 'DELETE' && deleteMatch) {
        requireExpectedOrigin(req, context.expectedOrigin)
        const deleted = await mutateStore((store) => {
          const annotation = store.annotations.find(({ id }) => id === deleteMatch[1])
          if (!annotation) return false
          if (annotation.author && annotation.author !== context.author) {
            throw new HttpError(403, 'Only the annotation author can delete it')
          }
          store.annotations = store.annotations.filter(({ id }) => id !== annotation.id)
          return true
        })
        if (!deleted) throw new HttpError(404, 'Annotation not found')
        sendJson(res, 200, { deleted: true })
        return true
      }

      res.setHeader('Allow', 'GET, POST, PATCH, DELETE')
      throw new HttpError(405, 'Method not allowed')
    } catch (error) {
      sendError(res, error)
      return true
    }
  }
}
