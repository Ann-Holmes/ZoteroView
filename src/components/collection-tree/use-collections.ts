import { useQuery } from '@tanstack/react-query'
import { useZoteroClient } from '@/context/ZoteroContext'

export function useCollections() {
  const client = useZoteroClient()

  return useQuery({
    queryKey: ['collections'],
    queryFn: () => client.getCollections(),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  })
}

export function useSubcollections(parentKey: string) {
  const client = useZoteroClient()

  return useQuery({
    queryKey: ['collections', parentKey, 'subcollections'],
    queryFn: () => client.getSubcollections(parentKey),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    enabled: !!parentKey,
  })
}
