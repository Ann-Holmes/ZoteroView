import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'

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
  rects: StoredRect[]
  selectedText: string
  comment?: string
  createdAt: string
}

interface AnnotationStore {
  version: 1
  annotations: StoredAnnotation[]
}

const dataDirectory = path.resolve(process.cwd(), '.data')
const dataFile = path.join(dataDirectory, 'annotations.json')
let writeQueue: Promise<unknown> = Promise.resolve()

async function readStore(): Promise<AnnotationStore> {
  try {
    return JSON.parse(await fs.promises.readFile(dataFile, 'utf8')) as AnnotationStore
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { version: 1, annotations: [] }
    }
    throw error
  }
}

async function writeStore(store: AnnotationStore) {
  await fs.promises.mkdir(dataDirectory, { recursive: true })
  const temporaryFile = `${dataFile}.tmp`
  await fs.promises.writeFile(temporaryFile, `${JSON.stringify(store, null, 2)}\n`, 'utf8')
  await fs.promises.rename(temporaryFile, dataFile)
}

function sendJson(res: ServerResponse, status: number, value: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(value))
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > 1_000_000) throw new Error('Request body is too large')
    chunks.push(buffer)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
}

function isValidRect(value: unknown): value is StoredRect {
  if (!value || typeof value !== 'object') return false
  const rect = value as Record<string, unknown>
  return ['x', 'y', 'width', 'height'].every(
    (key) => typeof rect[key] === 'number' && Number.isFinite(rect[key]),
  )
}

function isNewAnnotation(value: unknown): value is Omit<StoredAnnotation, 'id' | 'createdAt'> {
  if (!value || typeof value !== 'object') return false
  const annotation = value as Record<string, unknown>
  return (
    typeof annotation.itemKey === 'string'
    && annotation.itemKey.length > 0
    && typeof annotation.pageNumber === 'number'
    && Number.isInteger(annotation.pageNumber)
    && annotation.pageNumber > 0
    && ['highlight', 'underline', 'comment'].includes(String(annotation.type))
    && Array.isArray(annotation.rects)
    && annotation.rects.length > 0
    && annotation.rects.every(isValidRect)
    && typeof annotation.selectedText === 'string'
    && (annotation.comment === undefined || typeof annotation.comment === 'string')
  )
}

function mutateStore<T>(mutation: (store: AnnotationStore) => T | Promise<T>): Promise<T> {
  const operation = writeQueue.then(async () => {
    const store = await readStore()
    const result = await mutation(store)
    await writeStore(store)
    return result
  })
  writeQueue = operation.catch(() => undefined)
  return operation
}

async function annotationMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  if (!url.pathname.startsWith('/annotations')) {
    next()
    return
  }

  try {
    if (req.method === 'GET' && url.pathname === '/annotations') {
      await writeQueue
      const itemKey = url.searchParams.get('itemKey')
      const store = await readStore()
      const annotations = itemKey
        ? store.annotations.filter((annotation) => annotation.itemKey === itemKey)
        : store.annotations
      sendJson(res, 200, annotations)
      return
    }

    if (req.method === 'POST' && url.pathname === '/annotations') {
      const body = await readJsonBody(req)
      if (!isNewAnnotation(body)) {
        sendJson(res, 400, { error: 'Invalid annotation' })
        return
      }
      const annotation: StoredAnnotation = {
        ...body,
        id: randomUUID(),
        createdAt: new Date().toISOString(),
      }
      await mutateStore((store) => {
        store.annotations.push(annotation)
      })
      sendJson(res, 201, annotation)
      return
    }

    const deleteMatch = url.pathname.match(/^\/annotations\/([^/]+)$/)
    if (req.method === 'DELETE' && deleteMatch) {
      const annotationId = decodeURIComponent(deleteMatch[1])
      const deleted = await mutateStore((store) => {
        const originalLength = store.annotations.length
        store.annotations = store.annotations.filter(({ id }) => id !== annotationId)
        return store.annotations.length !== originalLength
      })
      sendJson(res, deleted ? 200 : 404, { deleted })
      return
    }

    sendJson(res, 405, { error: 'Method not allowed' })
  } catch (error) {
    console.error('annotation store error:', error)
    sendJson(res, 500, { error: 'Unable to persist annotation' })
  }
}

function installMiddleware(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(annotationMiddleware)
}

export function annotationStore(): Plugin {
  return {
    name: 'annotation-store',
    configureServer: installMiddleware,
    configurePreviewServer: installMiddleware,
  }
}
