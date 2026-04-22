import { createContext, useContext, useState, type ReactNode } from 'react'

interface SelectionContextType {
  selectedCollection: string | null
  setSelectedCollection: (key: string | null) => void
  selectedItemKey: string | null
  setSelectedItemKey: (key: string | null) => void
}

const SelectionContext = createContext<SelectionContextType | null>(null)

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null)
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null)

  return (
    <SelectionContext.Provider
      value={{ selectedCollection, setSelectedCollection, selectedItemKey, setSelectedItemKey }}
    >
      {children}
    </SelectionContext.Provider>
  )
}

export function useSelectedCollection() {
  const ctx = useContext(SelectionContext)
  if (!ctx) throw new Error('useSelectedCollection must be used within SelectionProvider')
  return {
    selectedCollection: ctx.selectedCollection,
    setSelectedCollection: ctx.setSelectedCollection,
  }
}

export function useSelectedItem() {
  const ctx = useContext(SelectionContext)
  if (!ctx) throw new Error('useSelectedItem must be used within SelectionProvider')
  return {
    selectedItemKey: ctx.selectedItemKey,
    setSelectedItemKey: ctx.setSelectedItemKey,
  }
}
