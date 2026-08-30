import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createZoteroClient } from '../client'

describe('createZoteroClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    global.fetch = vi.fn()
  })

  it('fetches collections with correct URL', async () => {
    const mockCollections = [{ key: 'ABC', data: { name: 'Test' } }]
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockCollections),
      headers: new Headers({ 'total-results': '1' }),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getCollections()

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/users/12345/collections/top?format=json',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Zotero-Allowed-Request': 'true' }),
      }),
    )
    expect(result).toEqual(mockCollections)
  })

  it('fetches items for a collection', async () => {
    const mockItems = [{ key: 'XYZ', data: { title: 'Test Item' } }]
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockItems),
      headers: new Headers({ 'total-results': '1' }),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getCollectionItems('ABC')

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/users/12345/collections/ABC/items/top?limit=100&start=0&format=json',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Zotero-Allowed-Request': 'true' }),
      }),
    )
    expect(result).toEqual(mockItems)
  })

  it('fetches single item detail', async () => {
    const mockItem = { key: 'XYZ', data: { title: 'Test' } }
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockItem),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getItem('XYZ')

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/users/12345/items/XYZ?format=json',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Zotero-Allowed-Request': 'true' }),
      }),
    )
    expect(result).toEqual(mockItem)
  })

  it('fetches item children (attachments/notes)', async () => {
    const mockChildren = [{ key: 'ATT1', data: { itemType: 'attachment' } }]
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockChildren),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getItemChildren('XYZ')

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/users/12345/items/XYZ/children?format=json',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Zotero-Allowed-Request': 'true' }),
      }),
    )
    expect(result).toEqual(mockChildren)
  })

  it('fetches PDF annotations from the local annotation service', async () => {
    const mockAnnotations = [{ id: 'annotation-1', itemKey: 'XYZ', pageNumber: 2 }]
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockAnnotations),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    const result = await client.getAnnotations('XYZ')

    expect(global.fetch).toHaveBeenCalledWith(
      '/annotations?itemKey=XYZ',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    )
    expect(result).toEqual(mockAnnotations)
  })

  it('creates, updates, and deletes PDF annotations', async () => {
    const annotation = {
      itemKey: 'XYZ',
      pageNumber: 1,
      type: 'highlight' as const,
      rects: [{ x: 0.1, y: 0.2, width: 0.3, height: 0.04 }],
      selectedText: 'Selected text',
    }
    ;(global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ ...annotation, id: 'annotation-1', createdAt: '2026-08-29' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ ...annotation, id: 'annotation-1', color: 'blue', createdAt: '2026-08-29' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ deleted: true }),
      })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    await client.createAnnotation(annotation)
    await client.updateAnnotation('annotation-1', { color: 'blue' })
    await client.deleteAnnotation('annotation-1')

    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      '/annotations',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(annotation) }),
    )
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      '/annotations/annotation-1',
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ color: 'blue' }) }),
    )
    expect(global.fetch).toHaveBeenNthCalledWith(
      3,
      '/annotations/annotation-1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('downloads a PDF by attachment key', async () => {
    const buffer = new ArrayBuffer(4)
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      arrayBuffer: () => Promise.resolve(buffer),
    })

    const client = createZoteroClient({ apiBase: '/api', userId: '12345' })
    await expect(client.getPdfFile('ABC12345')).resolves.toBe(buffer)
    expect(global.fetch).toHaveBeenCalledWith('/files/ABC12345')
    await expect(client.getPdfFile('../secret')).rejects.toThrow('Invalid PDF attachment key')
  })
})
