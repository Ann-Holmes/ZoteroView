import { Library } from 'lucide-react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { CollectionNode } from './CollectionNode'
import { useCollections } from './use-collections'
import { useSelectedCollection } from '@/context/SelectionContext'
import { cn } from '@/lib/utils'

export function CollectionTree() {
  const { data: collections, isLoading, error } = useCollections()
  const { selectedCollection, setSelectedCollection } = useSelectedCollection()

  if (isLoading) return <div className="p-3 text-sm text-muted-foreground">Loading...</div>
  if (error) return <div className="p-3 text-sm text-destructive">Failed to load collections</div>

  return (
    <ScrollArea className="flex-1 min-h-0">
      <div className="p-1">
        {/* My Library root */}
        <button
          className={cn(
            'w-full flex items-center gap-1.5 px-2 py-1 text-sm hover:bg-accent rounded-sm',
            selectedCollection === null && 'bg-accent text-accent-foreground',
          )}
          onClick={() => setSelectedCollection(null)}
        >
          <Library className="h-3.5 w-3.5 flex-shrink-0" />
          <span>My Library</span>
        </button>

        {collections?.map((collection) => (
          <CollectionNode
            key={collection.key}
            collection={collection}
            depth={1}
            isSelected={selectedCollection === collection.key}
            setSelectedCollection={setSelectedCollection}
          />
        ))}
      </div>
    </ScrollArea>
  )
}
