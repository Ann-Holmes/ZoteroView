export interface ZoteroCollection {
  key: string
  data: {
    name: string
    parentCollection?: string
  }
}

export interface ZoteroCreator {
  creatorType: string
  firstName?: string
  lastName?: string
  name?: string
}

export interface ZoteroItemData {
  itemType: string
  title?: string
  abstractNote?: string
  date?: string
  dateAdded?: string
  dateModified?: string
  url?: string
  DOI?: string
  [key: string]: unknown
}

export interface ZoteroEnclosure {
  href: string
  type: string
  title?: string
  length?: number
}

export interface ZoteroItemLinks {
  enclosure?: ZoteroEnclosure
  [key: string]: unknown
}

export interface ZoteroItem {
  key: string
  links?: ZoteroItemLinks
  data: ZoteroItemData & {
    creators?: ZoteroCreator[]
    tags?: Array<{ tag: string }>
    relations?: Record<string, string[]>
  }
}

export interface ZoteroAttachment extends ZoteroItem {
  data: ZoteroItemData & {
    contentType?: string
    linkMode?: string
    path?: string
    filename?: string
  }
}

export interface ZoteroConfig {
  apiBase: string
  userId: string
}
