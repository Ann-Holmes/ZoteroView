import { useState } from 'react'
import { Document, Outline, Thumbnail } from 'react-pdf'
import { Highlighter, MessageSquareText, Trash2, Underline } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { PdfAnnotation } from '@/api/types'

interface PDFSidebarProps {
  file: string
  currentPage: number
  onPageChange: (page: number) => void
  width: number
  annotations: PdfAnnotation[]
  onDeleteAnnotation: (annotationId: string) => void
}

export function PDFSidebar({
  file,
  currentPage,
  onPageChange,
  width,
  annotations,
  onDeleteAnnotation,
}: PDFSidebarProps) {
  return (
    <div className="border-r border-border flex-shrink-0 flex flex-col min-h-0" style={{ width }}>
      <Tabs defaultValue="outline" className="flex flex-col flex-1 min-h-0">
        <TabsList className="w-full rounded-none border-b flex-shrink-0">
          <TabsTrigger value="outline" className="flex-1 text-xs">Outline</TabsTrigger>
          <TabsTrigger value="thumbnails" className="flex-1 text-xs">Pages</TabsTrigger>
          <TabsTrigger value="annotations" className="flex-1 text-xs">
            Notes{annotations.length > 0 ? ` (${annotations.length})` : ''}
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="outline"
          className="flex-1 min-h-0 overflow-hidden m-0 flex flex-col"
        >
          <ScrollArea className="flex-1 min-h-0">
            <Document file={file}>
              <Outline
                className="[&_ul]:pl-4 [&_a]:block [&_a]:py-1 [&_a]:px-2 [&_a]:text-sm [&_a]:cursor-pointer [&_a]:rounded [&_a]:hover:bg-accent"
                onItemClick={({ pageNumber }: { pageNumber: number }) =>
                  onPageChange(pageNumber)
                }
              />
            </Document>
          </ScrollArea>
        </TabsContent>
        <TabsContent
          value="thumbnails"
          className="flex-1 min-h-0 overflow-hidden m-0 flex flex-col"
        >
          <ScrollArea className="flex-1 min-h-0">
            <div className="p-2 space-y-2">
              <ThumbnailList file={file} currentPage={currentPage} onPageChange={onPageChange} sidebarWidth={width} />
            </div>
          </ScrollArea>
        </TabsContent>
        <TabsContent
          value="annotations"
          className="flex-1 min-h-0 overflow-hidden m-0 flex flex-col"
        >
          <ScrollArea className="flex-1 min-h-0">
            <div className="p-2 space-y-2">
              {annotations.length === 0 && (
                <p className="px-2 py-4 text-xs text-muted-foreground text-center">
                  Select a tool, then select text in the PDF.
                </p>
              )}
              {annotations.map((annotation) => (
                <div key={annotation.id} className="rounded-md border bg-background p-2 text-xs">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => onPageChange(annotation.pageNumber)}
                    >
                      <span className="flex items-center gap-1 font-medium">
                        {annotation.type === 'highlight' && <Highlighter className="size-3" />}
                        {annotation.type === 'underline' && <Underline className="size-3" />}
                        {annotation.type === 'comment' && <MessageSquareText className="size-3" />}
                        Page {annotation.pageNumber}
                      </span>
                      {annotation.selectedText && (
                        <span className="mt-1 block line-clamp-2 text-muted-foreground">
                          “{annotation.selectedText}”
                        </span>
                      )}
                      {annotation.comment && (
                        <span className="mt-1 block text-foreground">{annotation.comment}</span>
                      )}
                    </button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => onDeleteAnnotation(annotation.id)}
                      title="Delete annotation"
                    >
                      <Trash2 className="size-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ThumbnailList({
  file,
  currentPage,
  onPageChange,
  sidebarWidth,
}: {
  file: string
  currentPage: number
  onPageChange: (page: number) => void
  sidebarWidth: number
}) {
  const [numPages, setNumPages] = useState(0)
  // Thumbnail width adapts to sidebar width (minus padding)
  const thumbnailWidth = Math.max(80, sidebarWidth - 32)

  return (
    <Document
      file={file}
      onLoadSuccess={({ numPages }) => setNumPages(numPages)}
    >
      {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
        <button
          key={pageNum}
          className={cn(
            'block w-full rounded border-2 transition-colors',
            currentPage === pageNum
              ? 'border-primary'
              : 'border-transparent hover:border-muted-foreground/30',
          )}
          onClick={() => onPageChange(pageNum)}
        >
          <Thumbnail pageNumber={pageNum} width={thumbnailWidth} />
        </button>
      ))}
    </Document>
  )
}
