import fs from 'node:fs'
import path from 'node:path'
import type { ServerConfig } from './config.js'
import { HttpError } from './http-error.js'

interface ZoteroAttachmentResponse {
  key?: string
  links?: {
    enclosure?: {
      href?: string
    }
  }
  data?: {
    contentType?: string
    filename?: string
    title?: string
  }
}

export interface ResolvedPdf {
  path: string
  filename: string
  size: number
}

const ZOTERO_BASE_URL = 'http://127.0.0.1:23119/api'
const ITEM_KEY_PATTERN = /^[A-Z0-9]{8}$/i

export function isZoteroItemKey(value: string) {
  return ITEM_KEY_PATTERN.test(value)
}

export async function fetchZoteroJson<T>(pathname: string): Promise<T> {
  const response = await fetch(`${ZOTERO_BASE_URL}${pathname}`, {
    headers: {
      Host: 'localhost:23119',
      'Zotero-Allowed-Request': 'true',
      'Zotero-API-Version': '3',
    },
  })
  if (!response.ok) {
    throw new HttpError(response.status, `Zotero API returned ${response.status}`)
  }
  return response.json() as Promise<T>
}

function fileHrefToPath(fileHref: string) {
  let url: URL
  try {
    url = new URL(fileHref)
  } catch {
    throw new HttpError(404, 'Attachment has an invalid file URL')
  }
  if (url.protocol !== 'file:' || url.hostname) {
    throw new HttpError(404, 'Attachment is not a local file')
  }

  let filePath = decodeURIComponent(url.pathname)
  const windowsDrive = filePath.match(/^\/([A-Z]):\//i)
  if (windowsDrive) {
    filePath = `/mnt/${windowsDrive[1].toLowerCase()}${filePath.slice(3)}`
  }
  return filePath
}

function isWithinRoot(filename: string, root: string) {
  const relative = path.relative(root, filename)
  return relative !== '' && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative)
}

async function canonicalRoots(roots: string[]) {
  const results = await Promise.allSettled(roots.map((root) => fs.promises.realpath(root)))
  return results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : [])
}

export async function resolvePdfAttachment(
  attachmentKey: string,
  config: ServerConfig,
): Promise<ResolvedPdf> {
  if (!isZoteroItemKey(attachmentKey)) throw new HttpError(400, 'Invalid attachment key')
  if (config.allowedPdfRoots.length === 0) {
    throw new HttpError(503, 'No allowed PDF storage roots are configured')
  }

  const attachment = await fetchZoteroJson<ZoteroAttachmentResponse>(
    `/users/${config.userId}/items/${attachmentKey}?format=json`,
  )
  if (
    attachment.key !== attachmentKey
    || attachment.data?.contentType !== 'application/pdf'
    || !attachment.links?.enclosure?.href
  ) {
    throw new HttpError(404, 'PDF attachment not found')
  }

  const candidate = fileHrefToPath(attachment.links.enclosure.href)
  let realFile: string
  try {
    realFile = await fs.promises.realpath(candidate)
  } catch {
    throw new HttpError(404, 'PDF file not found')
  }
  const roots = await canonicalRoots(config.allowedPdfRoots)
  if (!roots.some((root) => isWithinRoot(realFile, root))) {
    throw new HttpError(403, 'PDF file is outside the configured storage roots')
  }
  if (path.extname(realFile).toLowerCase() !== '.pdf') {
    throw new HttpError(404, 'Attachment is not a PDF file')
  }

  const stat = await fs.promises.stat(realFile)
  if (!stat.isFile()) throw new HttpError(404, 'PDF file not found')
  const filename = attachment.data.filename || attachment.data.title || `${attachmentKey}.pdf`
  return { path: realFile, filename, size: stat.size }
}
