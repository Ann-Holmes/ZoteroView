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
})
