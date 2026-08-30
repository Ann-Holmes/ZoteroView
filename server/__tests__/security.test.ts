import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAllowedZoteroApiUrl, redactLocalFilePaths } from '../api.js'
import { validateAnnotationUpdate, validateNewAnnotation } from '../annotations.js'
import type { ServerConfig } from '../config.js'
import { HttpError } from '../http-error.js'
import { resolvePdfAttachment } from '../zotero.js'

function testConfig(allowedPdfRoots: string[]): ServerConfig {
  return {
    host: '127.0.0.1',
    port: 6056,
    userId: '12345',
    allowedPdfRoots,
    publicOrigin: 'https://zotero.example.com',
    proxyToken: 'a'.repeat(32),
    dataFile: '/tmp/zotero-view-test-annotations.json',
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Zotero API allowlist', () => {
  it('allows only the read endpoints used by the application', () => {
    expect(isAllowedZoteroApiUrl(
      new URL('https://example.test/api/users/12345/items/ABC12345/children?format=json'),
      '12345',
    )).toBe(true)
    expect(isAllowedZoteroApiUrl(
      new URL('https://example.test/api/users/12345/items/top?limit=100&start=0&format=json'),
      '12345',
    )).toBe(true)
    expect(isAllowedZoteroApiUrl(
      new URL('https://example.test/api/local/authorize'),
      '12345',
    )).toBe(false)
    expect(isAllowedZoteroApiUrl(
      new URL('https://example.test/api/users/999/items/top?format=json'),
      '12345',
    )).toBe(false)
    expect(isAllowedZoteroApiUrl(
      new URL('https://example.test/api/users/12345/items/top?key=secret'),
      '12345',
    )).toBe(false)
  })

  it('removes local paths and replaces PDF enclosure URLs with attachment keys', () => {
    const safe = redactLocalFilePaths({
      key: 'ABC12345',
      data: { contentType: 'application/pdf', path: 'C:\\secret\\paper.pdf' },
      links: { enclosure: { href: 'file:///C:/secret/paper.pdf' } },
    })
    expect(safe).toEqual({
      key: 'ABC12345',
      data: { contentType: 'application/pdf' },
      links: { enclosure: { href: '/files/ABC12345' } },
    })
  })
})

describe('PDF attachment resolution', () => {
  it('serves a Zotero PDF inside an allowed canonical root', async () => {
    const temporaryRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'zotero-view-'))
    const storageRoot = path.join(temporaryRoot, 'storage')
    const pdfPath = path.join(storageRoot, 'ABC12345', 'paper.pdf')
    await fs.promises.mkdir(path.dirname(pdfPath), { recursive: true })
    await fs.promises.writeFile(pdfPath, 'pdf')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        key: 'ABC12345',
        data: { contentType: 'application/pdf', filename: 'paper.pdf' },
        links: { enclosure: { href: pathToFileURL(pdfPath).href } },
      }),
    }))

    try {
      await expect(resolvePdfAttachment('ABC12345', testConfig([storageRoot]))).resolves.toEqual({
        path: pdfPath,
        filename: 'paper.pdf',
        size: 3,
      })
    } finally {
      await fs.promises.rm(temporaryRoot, { recursive: true })
    }
  })

  it('rejects a symlink that escapes the allowed root', async () => {
    const temporaryRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'zotero-view-'))
    const storageRoot = path.join(temporaryRoot, 'storage')
    const outsidePdf = path.join(temporaryRoot, 'outside.pdf')
    const linkedPdf = path.join(storageRoot, 'ABC12345', 'paper.pdf')
    await fs.promises.mkdir(path.dirname(linkedPdf), { recursive: true })
    await fs.promises.writeFile(outsidePdf, 'pdf')
    await fs.promises.symlink(outsidePdf, linkedPdf)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        key: 'ABC12345',
        data: { contentType: 'application/pdf', filename: 'paper.pdf' },
        links: { enclosure: { href: pathToFileURL(linkedPdf).href } },
      }),
    }))

    try {
      await expect(resolvePdfAttachment('ABC12345', testConfig([storageRoot])))
        .rejects.toMatchObject({ status: 403 })
    } finally {
      await fs.promises.rm(temporaryRoot, { recursive: true })
    }
  })
})

describe('annotation validation', () => {
  const validAnnotation = {
    itemKey: 'ABC12345',
    pageNumber: 1,
    type: 'highlight',
    rects: [{ x: 0.1, y: 0.2, width: 0.3, height: 0.04 }],
    selectedText: 'Text',
  }

  it('accepts bounded normalized rectangles', () => {
    expect(validateNewAnnotation(validAnnotation)).toEqual({ ...validAnnotation, color: 'yellow' })
  })

  it('rejects out-of-page rectangles and empty comments', () => {
    expect(() => validateNewAnnotation({
      ...validAnnotation,
      rects: [{ x: 0.9, y: 0.2, width: 0.2, height: 0.04 }],
    })).toThrow(HttpError)
    expect(() => validateNewAnnotation({
      ...validAnnotation,
      type: 'comment',
      comment: ' ',
    })).toThrow(HttpError)
    expect(() => validateNewAnnotation({
      ...validAnnotation,
      color: 'orange',
    })).toThrow(HttpError)
  })

  it('allows only comment and color updates', () => {
    expect(validateAnnotationUpdate({ comment: 'A note', color: 'blue' }))
      .toEqual({ comment: 'A note', color: 'blue' })
    expect(() => validateAnnotationUpdate({})).toThrow(HttpError)
    expect(() => validateAnnotationUpdate({ pageNumber: 2 })).toThrow(HttpError)
  })
})
