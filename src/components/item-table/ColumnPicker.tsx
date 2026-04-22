import { Settings2 } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Checkbox } from '@/components/ui/checkbox'
import type { ColumnDef } from '@/hooks/use-column-config'
import { cn } from '@/lib/utils'

interface ColumnPickerProps {
  columns: ColumnDef[]
  onToggle: (key: string) => void
}

export function ColumnPicker({ columns, onToggle }: ColumnPickerProps) {
  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding',
          'text-sm font-medium whitespace-nowrap transition-all outline-none select-none',
          'hover:bg-muted hover:text-foreground',
          'size-8',
        )}
        aria-label="Configure columns"
      >
        <Settings2 className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-48">
        <div className="space-y-2">
          <p className="text-sm font-medium">Columns</p>
          {columns.map((col) => (
            <label key={col.key} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={col.visible}
                onCheckedChange={() => onToggle(col.key)}
              />
              {col.label}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
