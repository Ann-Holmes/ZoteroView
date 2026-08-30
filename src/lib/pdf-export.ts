import { zip } from 'fflate'
import type { QueryClient } from '@tanstack/react-query'
import type { ZoteroClient } from '@/api/client'
import type { ZoteroItem } from '@/api/types'
import { getYear } from '@/lib/format'

interface PdfExportProgress {
  completed: number
  total: number
}

// Leave room for the extraction directory under the legacy Windows MAX_PATH limit.
const WINDOWS_SAFE_FILENAME_LIMIT = 180

export function sanitizeFilename(value: string) {
  return [...value.normalize('NFC')]
    .map((character) => character.charCodeAt(0) < 32 ? '_' : character)
    .join('')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim()
    || 'document'
}

function truncateUtf16(value: string, maxLength: number) {
  let result = ''
  for (const character of value) {
    if (result.length + character.length > maxLength) break
    result += character
  }
  return result.replace(/[. ]+$/g, '')
}

function windowsNameKey(filename: string) {
  return filename.toLocaleLowerCase('en-US')
}

function fitPdfFilename(stem: string, suffix = '') {
  const extension = '.pdf'
  const available = WINDOWS_SAFE_FILENAME_LIMIT - extension.length - suffix.length
  return `${truncateUtf16(stem, available)}${suffix}${extension}`
}

function uniqueFilename(stem: string, usedNames: Set<string>) {
  let filename = fitPdfFilename(stem)
  if (!usedNames.has(windowsNameKey(filename))) {
    usedNames.add(windowsNameKey(filename))
    return filename
  }
  let counter = 2
  filename = fitPdfFilename(stem, ` (${counter})`)
  while (usedNames.has(windowsNameKey(filename))) {
    counter += 1
    filename = fitPdfFilename(stem, ` (${counter})`)
  }
  usedNames.add(windowsNameKey(filename))
  return filename
}

function firstAuthorForFilename(item: ZoteroItem) {
  const creators = item.data.creators
  const creator = creators?.find(({ creatorType }) => creatorType === 'author') || creators?.[0]
  if (!creator) return 'unknown-author'
  return sanitizeFilename(creator.lastName || creator.name || creator.firstName || 'unknown-author')
}

export function createPdfArchiveFilename(item: ZoteroItem) {
  const year = sanitizeFilename(getYear(item) || 'unknown-year')
  const author = firstAuthorForFilename(item)
  const title = sanitizeFilename(item.data.title || 'Untitled')
  return fitPdfFilename(`${year}_${author}_${title}`)
}

function createZip(files: Record<string, Uint8Array>): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    zip(files, { level: 0 }, (error, archive) => {
      if (error) reject(error)
      else resolve(archive)
    })
  })
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

export async function downloadPdf(
  client: ZoteroClient,
  attachmentKey: string,
  filename: string,
) {
  const buffer = await client.getPdfFile(attachmentKey)
  const safeStem = sanitizeFilename(filename).replace(/\.pdf$/i, '')
  saveBlob(new Blob([buffer], { type: 'application/pdf' }), fitPdfFilename(safeStem))
}

export async function exportPdfArchive(
  items: ZoteroItem[],
  client: ZoteroClient,
  queryClient: QueryClient,
  onProgress?: (progress: PdfExportProgress) => void,
) {
  const attachments: Array<{ attachment: ZoteroItem; parent: ZoteroItem }> = []
  for (const item of items) {
    const children = await queryClient.fetchQuery({
      queryKey: ['items', item.key, 'children'],
      queryFn: () => client.getItemChildren(item.key),
      staleTime: 30_000,
    })
    for (const attachment of children) {
      if (
        attachment.data.contentType === 'application/pdf'
        && attachment.links?.enclosure?.href
      ) {
        attachments.push({ attachment, parent: item })
      }
    }
  }

  if (attachments.length === 0) throw new Error('No PDF attachments found in the selected items')

  const archiveFiles: Record<string, Uint8Array> = {}
  const usedNames = new Set<string>()
  onProgress?.({ completed: 0, total: attachments.length })

  for (const [index, { attachment, parent }] of attachments.entries()) {
    const preferredName = createPdfArchiveFilename(parent)
    const filename = uniqueFilename(preferredName.slice(0, -4), usedNames)
    const buffer = await client.getPdfFile(attachment.key)
    archiveFiles[filename] = new Uint8Array(buffer)
    onProgress?.({ completed: index + 1, total: attachments.length })
  }

  const archive = await createZip(archiveFiles)
  const archiveBuffer = archive.buffer.slice(
    archive.byteOffset,
    archive.byteOffset + archive.byteLength,
  ) as ArrayBuffer
  const date = new Date().toISOString().slice(0, 10)
  saveBlob(new Blob([archiveBuffer], { type: 'application/zip' }), `zotero-pdfs-${date}.zip`)
  return attachments.length
}
