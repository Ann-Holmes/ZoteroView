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

export type PdfAnnotationType = 'highlight' | 'underline' | 'comment'
export type PdfAnnotationColor = 'yellow' | 'red' | 'green' | 'blue' | 'purple'

export interface PdfAnnotationRect {
  x: number
  y: number
  width: number
  height: number
}

export interface PdfAnnotation {
  id: string
  itemKey: string
  pageNumber: number
  type: PdfAnnotationType
  color?: PdfAnnotationColor
  rects: PdfAnnotationRect[]
  selectedText: string
  comment?: string
  author?: string
  createdAt: string
}

export type NewPdfAnnotation = Omit<PdfAnnotation, 'id' | 'createdAt' | 'author'>
export type UpdatePdfAnnotation = Pick<PdfAnnotation, 'color' | 'comment'>
