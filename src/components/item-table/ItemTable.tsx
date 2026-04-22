import { useState, useCallback, useMemo, useRef } from 'react'
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'
import { ItemTableRow } from './ItemTableRow'
import { ColumnPicker } from './ColumnPicker'
import { useItems } from './use-items'
import { useColumnConfig, type SortState } from '@/hooks/use-column-config'
import { useZoteroClient } from '@/context/ZoteroContext'
import { useNavigate } from 'react-router-dom'
import { getCellValue } from '@/lib/format'

export function ItemTable() {
  const { data: items, isLoading, error } = useItems()
  const { columns, visibleColumns, toggleColumn, columnWidths, setColumnWidths, sortConfig, setSortConfig } = useColumnConfig()
  const navigate = useNavigate()
  const client = useZoteroClient()
  const resizingRef = useRef<string | null>(null)
  const startXRef = useRef(0)
  const startWidthRef = useRef(0)

  const tableMinWidth = useMemo(() => {
    return visibleColumns.reduce((sum, col) => sum + (columnWidths[col.key] || col.width || 150), 0)
  }, [visibleColumns, columnWidths])

  const sortedItems = useMemo(() => {
    if (!items || !sortConfig) return items
    const { key, direction } = sortConfig
    return [...items].sort((a, b) => {
      const va = getCellValue(a, key)
      const vb = getCellValue(b, key)
      const cmp = va.localeCompare(vb, undefined, { numeric: true })
      return direction === 'desc' ? -cmp : cmp
    })
  }, [items, sortConfig])

  function handleSort(key: string) {
    setSortConfig((prev) => {
      if (!prev || prev.key !== key) return { key, direction: 'asc' }
      if (prev.direction === 'asc') return { key, direction: 'desc' }
      return null
    })
  }

  function handleResizeStart(e: React.MouseEvent, colKey: string) {
    e.preventDefault()
    e.stopPropagation()
    resizingRef.current = colKey
    startXRef.current = e.clientX
    startWidthRef.current = columnWidths[colKey] || 150

    function onMouseMove(e: MouseEvent) {
      if (!resizingRef.current) return
      const delta = e.clientX - startXRef.current
      const newWidth = Math.max(60, startWidthRef.current + delta)
      setColumnWidths((prev) => ({ ...prev, [resizingRef.current!]: newWidth }))
    }

    function onMouseUp() {
      resizingRef.current = null
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  function handleRowDoubleClick(itemKey: string) {
    openAttachment(itemKey)
  }

  async function openAttachment(itemKey: string) {
    try {
      const children = await client.getItemChildren(itemKey)
      const pdfAttachment = children.find(
        (c) => c.data.contentType === 'application/pdf'
      )
      const snapshot = children.find(
        (c) => c.data.itemType === 'attachment' && c.data.linkMode === 'linked_file'
      )

      if (pdfAttachment) {
        navigate(`/pdf/${itemKey}`)
      } else if (snapshot) {
        window.open((snapshot.data as Record<string, string>).url, '_blank')
      } else {
        const item = await client.getItem(itemKey)
        if (item.data.url) {
          window.open(item.data.url, '_blank')
        }
      }
    } catch (err) {
      console.error('Failed to open attachment:', err)
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Column header bar */}
      <div className="flex items-center justify-end px-3 py-1 border-b border-border bg-muted/30 flex-shrink-0">
        <ColumnPicker columns={columns} onToggle={toggleColumn} />
      </div>

      {/* Items table */}
      <div className="flex-1 min-h-0 overflow-auto">
        <table className="border-collapse" style={{ minWidth: tableMinWidth }}>
          <thead className="sticky top-0 bg-background z-10">
            <tr className="border-b border-border">
              {visibleColumns.map((col) => {
                const isSorted = sortConfig?.key === col.key
                return (
                  <th
                    key={col.key}
                    className="relative text-xs font-medium text-muted-foreground text-left px-3 py-1.5 select-none whitespace-nowrap"
                    style={{ width: columnWidths[col.key] || col.width || 150 }}
                  >
                    <div
                      className="flex items-center gap-1 cursor-pointer hover:text-foreground"
                      onClick={() => handleSort(col.key)}
                    >
                      {col.label}
                      {isSorted && sortConfig!.direction === 'asc' && <ArrowUp className="h-3 w-3" />}
                      {isSorted && sortConfig!.direction === 'desc' && <ArrowDown className="h-3 w-3" />}
                      {!isSorted && <ArrowUpDown className="h-3 w-3 opacity-30" />}
                    </div>
                    {/* Resize handle */}
                    <div
                      className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30 active:bg-primary/50"
                      onMouseDown={(e) => handleResizeStart(e, col.key)}
                    />
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={visibleColumns.length} className="text-center py-4 text-sm text-muted-foreground">
                  Loading items...
                </td>
              </tr>
            )}
            {error && (
              <tr>
                <td colSpan={visibleColumns.length} className="text-center py-4 text-sm text-destructive">
                  Failed to load items
                </td>
              </tr>
            )}
            {items && items.length === 0 && (
              <tr>
                <td colSpan={visibleColumns.length} className="text-center py-4 text-sm text-muted-foreground">
                  No items
                </td>
              </tr>
            )}
            {sortedItems?.map((item) => (
              <ItemTableRow
                key={item.key}
                item={item}
                columns={visibleColumns}
                onDoubleClick={() => handleRowDoubleClick(item.key)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
