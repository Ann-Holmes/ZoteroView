import { useState, useEffect } from 'react'

export interface ColumnDef {
  key: string
  label: string
  visible: boolean
}

const DEFAULT_COLUMNS: ColumnDef[] = [
  { key: 'title', label: 'Title', visible: true },
  { key: 'firstAuthor', label: 'Author', visible: true },
  { key: 'year', label: 'Year', visible: true },
  { key: 'itemType', label: 'Type', visible: true },
  { key: 'journal', label: 'Journal / Publisher', visible: true },
  { key: 'dateAdded', label: 'Date Added', visible: false },
]

const STORAGE_KEY = 'zotero-view-columns'

export function useColumnConfig() {
  const [columns, setColumns] = useState<ColumnDef[]>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ColumnDef[]
        const defaultKeys = DEFAULT_COLUMNS.map((c) => c.key)
        const merged = DEFAULT_COLUMNS.map((dc) => {
          const storedCol = parsed.find((p) => p.key === dc.key)
          return storedCol ? { ...dc, visible: storedCol.visible } : dc
        })
        parsed.forEach((p) => {
          if (!defaultKeys.includes(p.key)) merged.push(p)
        })
        return merged
      } catch {
        return DEFAULT_COLUMNS
      }
    }
    return DEFAULT_COLUMNS
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(columns))
  }, [columns])

  const visibleColumns = columns.filter((c) => c.visible)
  const toggleColumn = (key: string) => {
    setColumns((prev) =>
      prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c))
    )
  }

  return { columns, visibleColumns, toggleColumn }
}
