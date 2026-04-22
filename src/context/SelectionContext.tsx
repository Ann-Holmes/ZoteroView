import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'

// Split into separate contexts so changing selectedCollection
// does not re-render every row that only reads selectedItemKey.
const CollectionContext = createContext<string | null>(null)
const CollectionSetContext = createContext<((key: string | null) => void) | null>(null)
const ItemKeyContext = createContext<string | null>(null)
const ItemKeySetContext = createContext<((key: string | null) => void) | null>(null)

// Expanded collections — persisted across route changes
const ExpandedContext = createContext<Set<string>>(new Set())
const ToggleExpandedContext = createContext<((key: string) => void) | null>(null)

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null)
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null)
  const [expandedCollections, setExpandedCollections] = useState<Set<string>>(new Set())

  const toggleExpanded = useCallback((key: string) => {
    setExpandedCollections((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  return (
    <CollectionSetContext.Provider value={setSelectedCollection}>
      <ItemKeySetContext.Provider value={setSelectedItemKey}>
        <ExpandedContext.Provider value={expandedCollections}>
          <ToggleExpandedContext.Provider value={toggleExpanded}>
            <CollectionContext.Provider value={selectedCollection}>
              <ItemKeyContext.Provider value={selectedItemKey}>
                {children}
              </ItemKeyContext.Provider>
            </CollectionContext.Provider>
          </ToggleExpandedContext.Provider>
        </ExpandedContext.Provider>
      </ItemKeySetContext.Provider>
    </CollectionSetContext.Provider>
  )
}

export function useSelectedCollection() {
  const selectedCollection = useContext(CollectionContext)
  const setSelectedCollection = useContext(CollectionSetContext)
  if (setSelectedCollection === null) throw new Error('useSelectedCollection must be used within SelectionProvider')
  return { selectedCollection, setSelectedCollection }
}

export function useSelectedItem() {
  const selectedItemKey = useContext(ItemKeyContext)
  const setSelectedItemKey = useContext(ItemKeySetContext)
  if (setSelectedItemKey === null) throw new Error('useSelectedItem must be used within SelectionProvider')
  return { selectedItemKey, setSelectedItemKey }
}

export function useExpandedCollections() {
  const expanded = useContext(ExpandedContext)
  const toggle = useContext(ToggleExpandedContext)
  if (toggle === null) throw new Error('useExpandedCollections must be used within SelectionProvider')
  return {
    isExpanded: (key: string) => expanded.has(key),
    toggle,
  }
}
