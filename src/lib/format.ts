import type { ZoteroItem, ZoteroCreator } from '@/api/types'

export function formatCreatorName(creator: ZoteroCreator): string {
  if (creator.name) return creator.name
  return [creator.lastName, creator.firstName].filter(Boolean).join(', ')
}

export function getFirstAuthor(item: ZoteroItem): string {
  const creators = item.data.creators
  if (!creators || creators.length === 0) return ''
  return formatCreatorName(creators[0])
}

export function getYear(item: ZoteroItem): string {
  const date = item.data.date
  if (!date) return ''
  const match = date.match(/\d{4}/)
  return match ? match[0] : date
}

export function getJournalOrPublisher(item: ZoteroItem): string {
  const fields = item.data as Record<string, string>
  return fields.publicationTitle
    || fields.journalAbbreviation
    || fields.publisher
    || ''
}

export function zoteroFilePathToLocal(fileHref: string): string {
  let p = fileHref
  if (p.startsWith('file:///')) p = decodeURIComponent(p.slice(8))
  const m = p.match(/^([A-Z]):[\\/]/i)
  if (m) p = '/mnt/' + m[1].toLowerCase() + p.slice(2).replace(/\\/g, '/')
  return `/local-file${p}`
}

export function getCellValue(item: ZoteroItem, key: string): string {
  const fields = item.data as Record<string, string>
  switch (key) {
    case 'title':
      return fields.title || '(Untitled)'
    case 'firstAuthor':
      return getFirstAuthor(item)
    case 'year':
      return getYear(item)
    case 'itemType':
      return fields.itemType || ''
    case 'journal':
      return getJournalOrPublisher(item)
    case 'doi':
      return fields.DOI || ''
    case 'publisher':
      return fields.publisher || ''
    case 'pages':
      return fields.pages || ''
    case 'dateAdded':
      return fields.dateAdded ? fields.dateAdded.split('T')[0] : ''
    case 'dateModified':
      return fields.dateModified ? fields.dateModified.split('T')[0] : ''
    default:
      return ''
  }
}
