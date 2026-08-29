import { zip } from 'fflate'
import type { QueryClient } from '@tanstack/react-query'
import type { ZoteroClient } from '@/api/client'
import type { ZoteroItem } from '@/api/types'
import { zoteroFilePathToLocal } from '@/lib/format'

interface PdfExportProgress {
  completed: number
  total: number
}

function sanitizeFilename(value: string) {
  return [...value]
    .map((character) => character.charCodeAt(0) < 32 ? '_' : character)
    .join('')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, 160) || 'document'
}

function uniqueFilename(filename: string, usedNames: Set<string>) {
  if (!usedNames.has(filename)) {
    usedNames.add(filename)
    return filename
  }
  const extensionIndex = filename.toLowerCase().lastIndexOf('.pdf')
  const stem = extensionIndex === -1 ? filename : filename.slice(0, extensionIndex)
  let counter = 2
  let candidate = `${stem} (${counter}).pdf`
  while (usedNames.has(candidate)) {
    counter += 1
    candidate = `${stem} (${counter}).pdf`
  }
  usedNames.add(candidate)
  return candidate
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
  fileUrl: string,
  filename: string,
) {
  const buffer = await client.getLocalFile(fileUrl)
  saveBlob(new Blob([buffer], { type: 'application/pdf' }), sanitizeFilename(filename))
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
    const fileHref = attachment.links!.enclosure!.href
    const sourceName = String(attachment.data.filename || attachment.data.title || 'attachment.pdf')
    const pdfName = sourceName.toLowerCase().endsWith('.pdf') ? sourceName : `${sourceName}.pdf`
    const parentTitle = sanitizeFilename(parent.data.title || 'Untitled')
    const filename = uniqueFilename(`${parentTitle} - ${sanitizeFilename(pdfName)}`, usedNames)
    const buffer = await client.getLocalFile(zoteroFilePathToLocal(fileHref))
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
