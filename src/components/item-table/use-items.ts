import { useQuery } from '@tanstack/react-query'
import { useZoteroClient } from '@/context/ZoteroContext'
import { useSelectedCollection } from '@/context/SelectionContext'

export function useItems() {
  const client = useZoteroClient()
  const { selectedCollection } = useSelectedCollection()

  return useQuery({
    queryKey: selectedCollection
      ? ['items', 'collection', selectedCollection]
      : ['items', 'all'],
    queryFn: () =>
      selectedCollection
        ? client.getCollectionItems(selectedCollection)
        : client.getAllItems(),
    staleTime: 15_000,
    gcTime: 5 * 60_000,
  })
}
