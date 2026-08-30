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
  Download,
  Highlighter,
  Underline,
  MessageSquareText,
  MousePointer2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ANNOTATION_COLORS } from './annotation-style'
import type { PdfAnnotationColor, PdfAnnotationType } from '@/api/types'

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
  annotationTool: PdfAnnotationType | null
  onAnnotationToolChange: (tool: PdfAnnotationType | null) => void
  annotationColor: PdfAnnotationColor
  onAnnotationColorChange: (color: PdfAnnotationColor) => void
  onDownload: () => void
  isDownloading: boolean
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
  annotationTool,
  onAnnotationToolChange,
  annotationColor,
  onAnnotationColorChange,
  onDownload,
  isDownloading,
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
      <div className="w-px h-5 bg-border mx-1" />
      <Button
        variant={annotationTool === null ? 'secondary' : 'ghost'}
        size="icon"
        onClick={() => onAnnotationToolChange(null)}
        title="Select text, then choose an annotation"
      >
        <MousePointer2 className="h-4 w-4" />
      </Button>
      <Button
        variant={annotationTool === 'highlight' ? 'secondary' : 'ghost'}
        size="icon"
        onClick={() => onAnnotationToolChange('highlight')}
        title="Keep highlighting selected text"
      >
        <Highlighter className="h-4 w-4" />
      </Button>
      <Button
        variant={annotationTool === 'underline' ? 'secondary' : 'ghost'}
        size="icon"
        onClick={() => onAnnotationToolChange('underline')}
        title="Keep underlining selected text"
      >
        <Underline className="h-4 w-4" />
      </Button>
      <Button
        variant={annotationTool === 'comment' ? 'secondary' : 'ghost'}
        size="icon"
        onClick={() => onAnnotationToolChange('comment')}
        title="Add comments to selected text"
      >
        <MessageSquareText className="h-4 w-4" />
      </Button>
      <div className="ml-1 flex items-center gap-1 rounded-full border bg-muted/40 px-1.5 py-1">
        {ANNOTATION_COLORS.map((color) => (
          <button
            key={color.value}
            type="button"
            className="size-3.5 rounded-full border border-black/15 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{
              backgroundColor: color.swatch,
              boxShadow: annotationColor === color.value ? '0 0 0 2px var(--background), 0 0 0 3px var(--foreground)' : undefined,
            }}
            title={`${color.label} annotations`}
            aria-label={`${color.label} annotations`}
            aria-pressed={annotationColor === color.value}
            onClick={() => onAnnotationColorChange(color.value)}
          />
        ))}
      </div>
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
      <div className="w-px h-5 bg-border mx-1" />
      <Button
        variant="ghost"
        size="icon"
        onClick={onDownload}
        disabled={isDownloading}
        title="Download PDF"
      >
        <Download className="h-4 w-4" />
      </Button>
    </div>
  )
}
