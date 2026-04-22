import { useState, useEffect } from 'react'

export interface ColumnDef {
  key: string
  label: string
  visible: boolean
  width?: number
}

const DEFAULT_COLUMNS: ColumnDef[] = [
  { key: 'title', label: 'Title', visible: true, width: 300 },
  { key: 'firstAuthor', label: 'Author', visible: true, width: 180 },
  { key: 'year', label: 'Year', visible: true, width: 80 },
  { key: 'itemType', label: 'Type', visible: true, width: 120 },
  { key: 'journal', label: 'Journal / Publisher', visible: true, width: 200 },
  { key: 'doi', label: 'DOI', visible: false, width: 140 },
  { key: 'publisher', label: 'Publisher', visible: false, width: 140 },
  { key: 'pages', label: 'Pages', visible: false, width: 80 },
  { key: 'dateAdded', label: 'Date Added', visible: false, width: 120 },
  { key: 'dateModified', label: 'Date Modified', visible: false, width: 120 },
]

const STORAGE_KEY = 'zotero-view-columns'
const WIDTHS_KEY = 'zotero-view-column-widths'
const SORT_KEY = 'zotero-view-column-sort'

export interface SortState {
  key: string
  direction: 'asc' | 'desc'
}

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

  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() => {
    const stored = localStorage.getItem(WIDTHS_KEY)
    if (stored) {
      try {
        return JSON.parse(stored)
      } catch {
        return {}
      }
    }
    const defaults: Record<string, number> = {}
    for (const col of DEFAULT_COLUMNS) {
      if (col.width) defaults[col.key] = col.width
    }
    return defaults
  })

  const [sortConfig, setSortConfig] = useState<SortState | null>(() => {
    const stored = localStorage.getItem(SORT_KEY)
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        if (parsed.key && parsed.direction) return parsed
      } catch {
        // ignore
      }
    }
    return null
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(columns))
  }, [columns])

  useEffect(() => {
    localStorage.setItem(WIDTHS_KEY, JSON.stringify(columnWidths))
  }, [columnWidths])

  useEffect(() => {
    if (sortConfig) {
      localStorage.setItem(SORT_KEY, JSON.stringify(sortConfig))
    } else {
      localStorage.removeItem(SORT_KEY)
    }
  }, [sortConfig])

  const visibleColumns = columns.filter((c) => c.visible)
  const toggleColumn = (key: string) => {
    setColumns((prev) =>
      prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c))
    )
  }

  return { columns, visibleColumns, toggleColumn, columnWidths, setColumnWidths, sortConfig, setSortConfig }
}
