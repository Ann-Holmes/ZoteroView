import { cn } from '@/lib/utils'
import type { ZoteroItem } from '@/api/types'
import type { ColumnDef } from '@/hooks/use-column-config'
import { getCellValue } from '@/lib/format'
import { useSelectedItem } from '@/context/SelectionContext'

interface ItemTableRowProps {
  item: ZoteroItem
  columns: ColumnDef[]
  onDoubleClick: () => void
}

export function ItemTableRow({ item, columns, onDoubleClick }: ItemTableRowProps) {
  const { selectedItemKey, setSelectedItemKey } = useSelectedItem()
  const isSelected = selectedItemKey === item.key

  return (
    <tr
      className={cn(
        'cursor-pointer border-b border-border hover:bg-accent/50',
        isSelected && 'bg-accent',
      )}
      onClick={() => setSelectedItemKey(item.key)}
      onDoubleClick={onDoubleClick}
    >
      {columns.map((col) => (
        <td
          key={col.key}
          className="px-3 py-1.5 text-sm align-top whitespace-nowrap truncate max-w-0"
        >
          {col.key === 'title' ? (
            <span className="font-medium">{getCellValue(item, col.key)}</span>
          ) : (
            <span className="text-muted-foreground">{getCellValue(item, col.key)}</span>
          )}
        </td>
      ))}
    </tr>
  )
}
