import { cn } from '@/lib/utils'
import type { ZoteroItem } from '@/api/types'
import type { ColumnDef } from '@/hooks/use-column-config'
import { getFirstAuthor, getYear, getJournalOrPublisher } from '@/lib/format'
import { useSelectedItem } from '@/context/SelectionContext'

interface ItemTableRowProps {
  item: ZoteroItem
  columns: ColumnDef[]
  onDoubleClick: () => void
}

function getCellValue(item: ZoteroItem, key: string): string {
  switch (key) {
    case 'title':
      return item.data.title || '(Untitled)'
    case 'firstAuthor':
      return getFirstAuthor(item)
    case 'year':
      return getYear(item)
    case 'itemType':
      return item.data.itemType
    case 'journal':
      return getJournalOrPublisher(item)
    case 'dateAdded':
      return item.data.dateAdded || ''
    default:
      return ''
  }
}

export function ItemTableRow({ item, columns, onDoubleClick }: ItemTableRowProps) {
  const { selectedItemKey, setSelectedItemKey } = useSelectedItem()
  const isSelected = selectedItemKey === item.key

  return (
    <div
      className={cn(
        'flex items-center px-3 py-1.5 text-sm border-b border-border cursor-pointer',
        'hover:bg-accent/50',
        isSelected && 'bg-accent',
      )}
      onClick={() => setSelectedItemKey(item.key)}
      onDoubleClick={onDoubleClick}
    >
      {columns.map((col) => (
        <div
          key={col.key}
          className="truncate mr-4"
          style={{ minWidth: col.key === 'title' ? 200 : 80, flex: col.key === 'title' ? 1 : undefined }}
        >
          {col.key === 'title' ? (
            <span className="font-medium">{getCellValue(item, col.key)}</span>
          ) : (
            <span className="text-muted-foreground">{getCellValue(item, col.key)}</span>
          )}
        </div>
      ))}
    </div>
  )
}
