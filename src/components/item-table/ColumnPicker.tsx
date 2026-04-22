import { Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Checkbox } from '@/components/ui/checkbox'
import type { ColumnDef } from '@/hooks/use-column-config'

interface ColumnPickerProps {
  columns: ColumnDef[]
  onToggle: (key: string) => void
}

export function ColumnPicker({ columns, onToggle }: ColumnPickerProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" title="Configure columns">
          <Settings2 className="h-4 w-4" />
        </Button>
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
