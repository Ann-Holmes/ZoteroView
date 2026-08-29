import { cn } from '@/lib/utils'
import type { ZoteroItem } from '@/api/types'
import type { ColumnDef } from '@/hooks/use-column-config'
import { getCellValue } from '@/lib/format'
import { useSelectedItem } from '@/context/SelectionContext'
import { Checkbox } from '@/components/ui/checkbox'

interface ItemTableRowProps {
  item: ZoteroItem
  columns: ColumnDef[]
  onDoubleClick: () => void
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

export function ItemTableRow({
  item,
  columns,
  onDoubleClick,
  checked,
  onCheckedChange,
}: ItemTableRowProps) {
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
      <td
        className="w-10 px-3 py-1.5"
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        <Checkbox
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-label={`Select ${item.data.title || 'item'}`}
        />
      </td>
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
