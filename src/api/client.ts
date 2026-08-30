import type {
  NewPdfAnnotation,
  PdfAnnotation,
  UpdatePdfAnnotation,
  ZoteroCollection,
  ZoteroConfig,
  ZoteroItem,
} from './types'

export function createZoteroClient(config: ZoteroConfig) {
  const { apiBase, userId } = config
  const baseUrl = `${apiBase}/users/${userId}`

  async function apiFetch<T>(path: string): Promise<T> {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Zotero-Allowed-Request': 'true' },
    })
    if (!res.ok) throw new Error(`Zotero API error: ${res.status} ${res.statusText}`)
    return res.json()
  }

  async function annotationFetch<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`/annotations${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
    if (!res.ok) throw new Error(`Annotation API error: ${res.status} ${res.statusText}`)
    return res.json()
  }

  return {
    async getCollections(): Promise<ZoteroCollection[]> {
      return apiFetch<ZoteroCollection[]>('/collections/top?format=json')
    },

    async getSubcollections(collectionKey: string): Promise<ZoteroCollection[]> {
      return apiFetch<ZoteroCollection[]>(`/collections/${collectionKey}/collections?format=json`)
    },

    async getCollectionItems(collectionKey: string, start = 0): Promise<ZoteroItem[]> {
      return apiFetch<ZoteroItem[]>(
        `/collections/${collectionKey}/items/top?limit=100&start=${start}&format=json`
      )
    },

    async getAllItems(start = 0): Promise<ZoteroItem[]> {
      return apiFetch<ZoteroItem[]>(
        `/items/top?limit=100&start=${start}&format=json`
      )
    },

    async getItem(itemKey: string): Promise<ZoteroItem> {
      return apiFetch<ZoteroItem>(`/items/${itemKey}?format=json`)
    },

    async getItemChildren(itemKey: string): Promise<ZoteroItem[]> {
      return apiFetch<ZoteroItem[]>(`/items/${itemKey}/children?format=json`)
    },

    async getItemTypes(): Promise<Array<{ itemType: string; localized: string }>> {
      const res = await fetch(`${apiBase}/itemTypes?format=json`, {
        headers: { 'Zotero-Allowed-Request': 'true' },
      })
      return res.json()
    },

    async getItemFields(): Promise<Array<{ field: string; localized: string }>> {
      const res = await fetch(`${apiBase}/itemFields?format=json`, {
        headers: { 'Zotero-Allowed-Request': 'true' },
      })
      return res.json()
    },

    async getAnnotations(itemKey: string): Promise<PdfAnnotation[]> {
      return annotationFetch<PdfAnnotation[]>(`?itemKey=${encodeURIComponent(itemKey)}`)
    },

    async createAnnotation(annotation: NewPdfAnnotation): Promise<PdfAnnotation> {
      return annotationFetch<PdfAnnotation>('', {
        method: 'POST',
        body: JSON.stringify(annotation),
      })
    },

    async deleteAnnotation(annotationId: string): Promise<{ deleted: boolean }> {
      return annotationFetch<{ deleted: boolean }>(`/${encodeURIComponent(annotationId)}`, {
        method: 'DELETE',
      })
    },

    async updateAnnotation(
      annotationId: string,
      update: UpdatePdfAnnotation,
    ): Promise<PdfAnnotation> {
      return annotationFetch<PdfAnnotation>(`/${encodeURIComponent(annotationId)}`, {
        method: 'PATCH',
        body: JSON.stringify(update),
      })
    },

    async getPdfFile(attachmentKey: string): Promise<ArrayBuffer> {
      if (!/^[A-Z0-9]{8}$/i.test(attachmentKey)) throw new Error('Invalid PDF attachment key')
      const res = await fetch(`/files/${encodeURIComponent(attachmentKey)}`)
      if (!res.ok) throw new Error(`File download error: ${res.status} ${res.statusText}`)
      return res.arrayBuffer()
    },
  }
}

export type ZoteroClient = ReturnType<typeof createZoteroClient>
