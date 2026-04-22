import { useState } from 'react'
import { Document, Outline, Thumbnail } from 'react-pdf'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

interface PDFSidebarProps {
  file: string
  currentPage: number
  onPageChange: (page: number) => void
  className?: string
}

export function PDFSidebar({ file, currentPage, onPageChange, className }: PDFSidebarProps) {
  return (
    <div className={cn('w-56 border-r border-border flex-shrink-0 flex flex-col', className)}>
      <Tabs defaultValue="outline" className="flex flex-col flex-1">
        <TabsList className="w-full rounded-none border-b">
          <TabsTrigger value="outline" className="flex-1 text-xs">Outline</TabsTrigger>
          <TabsTrigger value="thumbnails" className="flex-1 text-xs">Pages</TabsTrigger>
        </TabsList>
        <TabsContent value="outline" className="flex-1 overflow-hidden m-0">
          <ScrollArea className="h-full">
            <Document file={file}>
              <Outline
                onItemClick={({ pageNumber }: { pageNumber: number }) =>
                  onPageChange(pageNumber)
                }
              />
            </Document>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="thumbnails" className="flex-1 overflow-hidden m-0">
          <ScrollArea className="h-full p-2 space-y-2">
            <ThumbnailList file={file} currentPage={currentPage} onPageChange={onPageChange} />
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
}: {
  file: string
  currentPage: number
  onPageChange: (page: number) => void
}) {
  const [numPages, setNumPages] = useState(0)

  return (
    <Document
      file={file}
      onLoadSuccess={({ numPages }) => setNumPages(numPages)}
    >
      {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
        <button
          key={pageNum}
          className={cn(
            'block mx-auto rounded border-2 transition-colors',
            currentPage === pageNum
              ? 'border-primary'
              : 'border-transparent hover:border-muted-foreground/30',
          )}
          onClick={() => onPageChange(pageNum)}
        >
          <Thumbnail pageNumber={pageNum} width={140} />
        </button>
      ))}
    </Document>
  )
}
