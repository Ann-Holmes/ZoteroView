import { describe, expect, it } from 'vitest'
import type { ZoteroItem } from '@/api/types'
import { createPdfArchiveFilename, sanitizeFilename } from '@/lib/pdf-export'

function item(overrides: Partial<ZoteroItem['data']> = {}): ZoteroItem {
  return {
    key: 'ABC12345',
    data: {
      itemType: 'journalArticle',
      title: 'A useful paper',
      date: '2024-03-02',
      creators: [{ creatorType: 'author', firstName: 'Ada', lastName: 'Lovelace' }],
      ...overrides,
    },
  }
}

describe('PDF archive filenames', () => {
  it('uses year, first-author surname, and title', () => {
    expect(createPdfArchiveFilename(item())).toBe('2024_Lovelace_A useful paper.pdf')
  })

  it('removes Windows-invalid characters', () => {
    expect(createPdfArchiveFilename(item({ title: 'A: paper? <draft>' })))
      .toBe('2024_Lovelace_A_ paper_ _draft_.pdf')
    expect(sanitizeFilename('paper. ')).toBe('paper')
  })

  it('leaves room for the extraction directory under the Windows path limit', () => {
    const filename = createPdfArchiveFilename(item({ title: `Long ${'文'.repeat(300)}😀` }))
    expect(filename.length).toBeLessThanOrEqual(180)
    expect(filename.endsWith('.pdf')).toBe(true)
  })

  it('uses readable fallbacks for missing metadata', () => {
    expect(createPdfArchiveFilename(item({ title: '', date: '', creators: [] })))
      .toBe('unknown-year_unknown-author_Untitled.pdf')
  })
})
