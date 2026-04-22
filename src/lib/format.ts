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
