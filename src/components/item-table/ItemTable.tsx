import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { ItemTableRow } from './ItemTableRow'
import { ColumnPicker } from './ColumnPicker'
import { useItems } from './use-items'
import { useColumnConfig } from '@/hooks/use-column-config'
import { useZoteroClient } from '@/context/ZoteroContext'
import { useNavigate } from 'react-router-dom'

export function ItemTable() {
  const { data: items, isLoading, error } = useItems()
  const { visibleColumns, columns, toggleColumn } = useColumnConfig()
  const navigate = useNavigate()
  const client = useZoteroClient()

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
      <ScrollArea className="flex-1 min-h-0">
        <Table>
          <TableHeader>
            <TableRow>
              {visibleColumns.map((col) => (
                <TableHead
                  key={col.key}
                  className={cn(
                    'text-xs font-medium text-muted-foreground',
                    col.key === 'title' && 'min-w-[200px]',
                  )}
                >
                  {col.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <td colSpan={visibleColumns.length} className="text-center py-4 text-sm text-muted-foreground">
                  Loading items...
                </td>
              </TableRow>
            )}
            {error && (
              <TableRow>
                <td colSpan={visibleColumns.length} className="text-center py-4 text-sm text-destructive">
                  Failed to load items
                </td>
              </TableRow>
            )}
            {items && items.length === 0 && (
              <TableRow>
                <td colSpan={visibleColumns.length} className="text-center py-4 text-sm text-muted-foreground">
                  No items
                </td>
              </TableRow>
            )}
            {items?.map((item) => (
              <ItemTableRow
                key={item.key}
                item={item}
                columns={visibleColumns}
                onDoubleClick={() => handleRowDoubleClick(item.key)}
              />
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
    </div>
  )
}
