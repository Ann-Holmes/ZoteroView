import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useQueryClient } from '@tanstack/react-query'

interface ToolbarProps {
  title?: string
}

export function Toolbar({ title }: ToolbarProps) {
  const queryClient = useQueryClient()

  function handleRefresh() {
    queryClient.invalidateQueries()
  }

  return (
    <div className="flex items-center justify-between h-10 px-3 border-b border-border flex-shrink-0">
      <span className="text-sm font-medium text-muted-foreground">{title}</span>
      <Button variant="ghost" size="icon" onClick={handleRefresh} title="Refresh">
        <RefreshCw className="h-4 w-4" />
      </Button>
    </div>
  )
}
