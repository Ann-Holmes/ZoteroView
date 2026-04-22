import { ScrollArea } from '@/components/ui/scroll-area'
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
    <div className="flex flex-col flex-1">
      {/* Column header row */}
      <div className="flex items-center px-3 py-1.5 text-xs font-medium text-muted-foreground border-b border-border bg-muted/30">
        {visibleColumns.map((col) => (
          <div
            key={col.key}
            className="truncate mr-4"
            style={{ minWidth: col.key === 'title' ? 200 : 80, flex: col.key === 'title' ? 1 : undefined }}
          >
            {col.label}
          </div>
        ))}
        <div className="ml-auto">
          <ColumnPicker columns={columns} onToggle={toggleColumn} />
        </div>
      </div>

      {/* Items */}
      <ScrollArea className="flex-1">
        {isLoading && (
          <div className="p-4 text-sm text-muted-foreground">Loading items...</div>
        )}
        {error && (
          <div className="p-4 text-sm text-destructive">Failed to load items</div>
        )}
        {items && items.length === 0 && (
          <div className="p-4 text-sm text-muted-foreground">No items</div>
        )}
        {items?.map((item) => (
          <ItemTableRow
            key={item.key}
            item={item}
            columns={visibleColumns}
            onDoubleClick={() => handleRowDoubleClick(item.key)}
          />
        ))}
      </ScrollArea>
    </div>
  )
}
