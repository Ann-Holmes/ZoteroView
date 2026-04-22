import { createContext, useContext, useState, type ReactNode } from 'react'

// Split into two contexts so changing selectedCollection
// does not re-render every row that only reads selectedItemKey.
const CollectionContext = createContext<string | null>(null)
const CollectionSetContext = createContext<((key: string | null) => void) | null>(null)
const ItemKeyContext = createContext<string | null>(null)
const ItemKeySetContext = createContext<((key: string | null) => void) | null>(null)

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null)
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null)

  return (
    <CollectionSetContext.Provider value={setSelectedCollection}>
      <ItemKeySetContext.Provider value={setSelectedItemKey}>
        <CollectionContext.Provider value={selectedCollection}>
          <ItemKeyContext.Provider value={selectedItemKey}>
            {children}
          </ItemKeyContext.Provider>
        </CollectionContext.Provider>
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
