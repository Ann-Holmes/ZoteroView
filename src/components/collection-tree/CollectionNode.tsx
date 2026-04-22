import { useState } from 'react'
import { ChevronRight, ChevronDown, Folder, FolderOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSubcollections } from './use-collections'
import type { ZoteroCollection } from '@/api/types'
import { useSelectedCollection } from '@/context/SelectionContext'

interface CollectionNodeProps {
  collection: ZoteroCollection
  depth: number
}

export function CollectionNode({ collection, depth }: CollectionNodeProps) {
  const [expanded, setExpanded] = useState(false)
  const { data: subcollections } = useSubcollections(expanded ? collection.key : '')
  const hasChildren = subcollections && subcollections.length > 0
  const { selectedCollection, setSelectedCollection } = useSelectedCollection()

  const isSelected = selectedCollection === collection.key

  return (
    <div>
      <button
        className={cn(
          'w-full flex items-center gap-1 px-2 py-1 text-sm hover:bg-accent rounded-sm text-left',
          isSelected && 'bg-accent text-accent-foreground',
        )}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => {
          setSelectedCollection(collection.key)
        }}
      >
        <span
          className="flex-shrink-0"
          onClick={(e) => {
            e.stopPropagation()
            if (hasChildren) setExpanded(!expanded)
          }}
        >
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </span>
        {expanded ? (
          <FolderOpen className="h-3.5 w-3.5 flex-shrink-0" />
        ) : (
          <Folder className="h-3.5 w-3.5 flex-shrink-0" />
        )}
        <span className="truncate">{collection.data.name}</span>
      </button>
      {expanded && hasChildren && (
        <div>
          {subcollections!.map((child) => (
            <CollectionNode
              key={child.key}
              collection={child}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}
