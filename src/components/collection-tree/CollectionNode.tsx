import { useState, useEffect, memo } from 'react'
import { ChevronRight, ChevronDown, Folder, FolderOpen, File } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSubcollections } from './use-collections'
import { useExpandedCollections } from '@/context/SelectionContext'
import type { ZoteroCollection } from '@/api/types'

interface CollectionNodeProps {
  collection: ZoteroCollection
  depth: number
  isSelected: boolean
  setSelectedCollection: (key: string | null) => void
}

export const CollectionNode = memo(function CollectionNode({ collection, depth, isSelected, setSelectedCollection }: CollectionNodeProps) {
  const { isExpanded, toggle } = useExpandedCollections()
  const expanded = isExpanded(collection.key)
  const [knownHasChildren, setKnownHasChildren] = useState<boolean | null>(null)
  const { data: subcollections } = useSubcollections(expanded ? collection.key : '')
  const hasChildren = knownHasChildren ?? true

  // Remember whether this collection has children once we fetch
  useEffect(() => {
    if (subcollections !== undefined) {
      setKnownHasChildren(subcollections.length > 0)
    }
  }, [subcollections])

  function handleClick() {
    setSelectedCollection(collection.key)
    if (!expanded) {
      toggle(collection.key)
    }
  }

  function handleChevronClick(e: React.MouseEvent) {
    e.stopPropagation()
    toggle(collection.key)
  }

  return (
    <div>
      <button
        className={cn(
          'w-full flex items-center gap-1 px-2 py-1 text-sm hover:bg-accent rounded-sm text-left',
          isSelected && 'bg-accent text-accent-foreground',
        )}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={handleClick}
      >
        {hasChildren ? (
          <span className="flex-shrink-0" onClick={handleChevronClick}>
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </span>
        ) : (
          <span className="w-3.5 flex-shrink-0" />
        )}
        {expanded && hasChildren ? (
          <FolderOpen className="h-3.5 w-3.5 flex-shrink-0" />
        ) : hasChildren ? (
          <Folder className="h-3.5 w-3.5 flex-shrink-0" />
        ) : (
          <File className="h-3.5 w-3.5 flex-shrink-0" />
        )}
        <span className="truncate">{collection.data.name}</span>
      </button>
      {expanded && hasChildren && subcollections && (
        <div>
          {subcollections.map((child) => (
            <CollectionNode
              key={child.key}
              collection={child}
              depth={depth + 1}
              isSelected={false}
              setSelectedCollection={setSelectedCollection}
            />
          ))}
        </div>
      )}
    </div>
  )
})
