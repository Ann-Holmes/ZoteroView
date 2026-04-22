import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
  PanelLeftClose,
  PanelLeft,
  LayoutList,
  LayoutGrid,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type ViewMode = 'single' | 'scroll'

interface PDFToolbarProps {
  currentPage: number
  numPages: number
  scale: number
  viewMode: ViewMode
  onPageChange: (page: number) => void
  onZoomIn: () => void
  onZoomOut: () => void
  onBack: () => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
  onViewModeChange: (mode: ViewMode) => void
}

export function PDFToolbar({
  currentPage,
  numPages,
  scale,
  viewMode,
  onPageChange,
  onZoomIn,
  onZoomOut,
  onBack,
  sidebarOpen,
  onToggleSidebar,
  onViewModeChange,
}: PDFToolbarProps) {
  return (
    <div className="flex items-center gap-1 h-10 px-3 border-b border-border bg-background flex-shrink-0">
      <Button variant="ghost" size="icon" onClick={onBack} title="Back to items">
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <div className="w-px h-5 bg-border mx-1" />
      <Button variant="ghost" size="icon" onClick={onToggleSidebar} title="Toggle sidebar">
        {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeft className="h-4 w-4" />}
      </Button>
      <div className="w-px h-5 bg-border mx-1" />
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onViewModeChange(viewMode === 'single' ? 'scroll' : 'single')}
        title={viewMode === 'single' ? 'Continuous scroll' : 'Single page'}
      >
        {viewMode === 'single' ? (
          <LayoutList className="h-4 w-4" />
        ) : (
          <LayoutGrid className="h-4 w-4" />
        )}
      </Button>
      <div className="flex-1" />
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="text-sm tabular-nums min-w-[60px] text-center">
        {currentPage} / {numPages}
      </span>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= numPages}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
      <div className="w-px h-5 bg-border mx-1" />
      <Button variant="ghost" size="icon" onClick={onZoomOut} title="Zoom out">
        <ZoomOut className="h-4 w-4" />
      </Button>
      <span className="text-sm tabular-nums min-w-[50px] text-center">
        {Math.round(scale * 100)}%
      </span>
      <Button variant="ghost" size="icon" onClick={onZoomIn} title="Zoom in">
        <ZoomIn className="h-4 w-4" />
      </Button>
    </div>
  )
}
