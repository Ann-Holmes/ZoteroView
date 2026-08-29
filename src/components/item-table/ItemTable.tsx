import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpDown, ArrowUp, ArrowDown, Download, LoaderCircle } from 'lucide-react'
import { ItemTableRow } from './ItemTableRow'
import { ColumnPicker } from './ColumnPicker'
import { useItems } from './use-items'
import { useColumnConfig } from '@/hooks/use-column-config'
import { useNavigate } from 'react-router-dom'
import { getCellValue } from '@/lib/format'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { useZoteroClient } from '@/context/ZoteroContext'
import { useQueryClient } from '@tanstack/react-query'
import { exportPdfArchive } from '@/lib/pdf-export'

export function ItemTable() {
  const { data: items, isLoading, error } = useItems()
  const { columns, visibleColumns, toggleColumn, columnWidths, setColumnWidths, sortConfig, setSortConfig } = useColumnConfig()
  const navigate = useNavigate()
  const client = useZoteroClient()
  const queryClient = useQueryClient()
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [isExporting, setIsExporting] = useState(false)
  const [exportStatus, setExportStatus] = useState<string | null>(null)
  const resizingRef = useRef<string | null>(null)
  const startXRef = useRef(0)
  const startWidthRef = useRef(0)

  const tableMinWidth = useMemo(() => {
    return 40 + visibleColumns.reduce((sum, col) => sum + (columnWidths[col.key] || col.width || 150), 0)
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

  useEffect(() => {
    const visibleKeys = new Set(items?.map(({ key }) => key) ?? [])
    setSelectedKeys((previous) => {
      const next = new Set([...previous].filter((key) => visibleKeys.has(key)))
      if (next.size === previous.size && [...next].every((key) => previous.has(key))) return previous
      return next
    })
  }, [items])

  const allSelected = !!sortedItems?.length && sortedItems.every(({ key }) => selectedKeys.has(key))
  const partiallySelected = selectedKeys.size > 0 && !allSelected

  function toggleAll(checked: boolean) {
    setSelectedKeys(checked ? new Set(sortedItems?.map(({ key }) => key)) : new Set())
  }

  function toggleItem(itemKey: string, checked: boolean) {
    setSelectedKeys((previous) => {
      const next = new Set(previous)
      if (checked) next.add(itemKey)
      else next.delete(itemKey)
      return next
    })
  }

  async function handleExport() {
    if (!items || selectedKeys.size === 0) return
    setIsExporting(true)
    setExportStatus('Finding PDF attachments…')
    try {
      const selectedItems = items.filter(({ key }) => selectedKeys.has(key))
      const count = await exportPdfArchive(selectedItems, client, queryClient, ({ completed, total }) => {
        setExportStatus(`Downloading PDFs ${completed}/${total}…`)
      })
      setExportStatus(`Exported ${count} PDF${count === 1 ? '' : 's'}`)
    } catch (error) {
      setExportStatus(error instanceof Error ? error.message : 'PDF export failed')
    } finally {
      setIsExporting(false)
    }
  }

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
    navigate(`/pdf/${itemKey}`)
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Column header bar */}
      <div className="flex items-center gap-2 px-3 py-1 border-b border-border bg-muted/30 flex-shrink-0">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleExport()}
          disabled={selectedKeys.size === 0 || isExporting}
        >
          {isExporting ? <LoaderCircle className="animate-spin" /> : <Download />}
          Export PDFs{selectedKeys.size > 0 ? ` (${selectedKeys.size})` : ''}
        </Button>
        {exportStatus && (
          <span className="truncate text-xs text-muted-foreground" title={exportStatus}>
            {exportStatus}
          </span>
        )}
        <div className="flex-1" />
        <ColumnPicker columns={columns} onToggle={toggleColumn} />
      </div>

      {/* Items table */}
      <div className="flex-1 min-h-0 overflow-auto">
        <table className="border-collapse" style={{ minWidth: tableMinWidth }}>
          <thead className="sticky top-0 bg-background z-10">
            <tr className="border-b border-border">
              <th className="w-10 px-3 py-1.5">
                <Checkbox
                  checked={allSelected}
                  indeterminate={partiallySelected}
                  onCheckedChange={toggleAll}
                  aria-label="Select all visible items"
                />
              </th>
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
                <td colSpan={visibleColumns.length + 1} className="text-center py-4 text-sm text-muted-foreground">
                  Loading items...
                </td>
              </tr>
            )}
            {error && (
              <tr>
                <td colSpan={visibleColumns.length + 1} className="text-center py-4 text-sm text-destructive">
                  Failed to load items
                </td>
              </tr>
            )}
            {items && items.length === 0 && (
              <tr>
                <td colSpan={visibleColumns.length + 1} className="text-center py-4 text-sm text-muted-foreground">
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
                checked={selectedKeys.has(item.key)}
                onCheckedChange={(checked) => toggleItem(item.key, checked)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
