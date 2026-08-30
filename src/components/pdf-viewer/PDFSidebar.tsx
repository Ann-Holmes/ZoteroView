import { useEffect, useMemo, useRef, useState } from 'react'
import { Document, Outline, Thumbnail } from 'react-pdf'
import { Check, Highlighter, MessageSquareText, Pencil, Trash2, Underline, X } from 'lucide-react'
import { ANNOTATION_COLORS, annotationColor, annotationSwatch, annotationTypeLabel } from './annotation-style'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { PdfAnnotation, UpdatePdfAnnotation } from '@/api/types'

export type PDFSidebarTab = 'outline' | 'thumbnails' | 'annotations'

interface PDFSidebarProps {
  file: string
  currentPage: number
  onPageChange: (page: number) => void
  width: number
  activeTab: PDFSidebarTab
  onTabChange: (tab: PDFSidebarTab) => void
  annotations: PdfAnnotation[]
  selectedAnnotationId: string | null
  onSelectAnnotation: (annotation: PdfAnnotation) => void
  onUpdateAnnotation: (annotationId: string, update: UpdatePdfAnnotation) => Promise<PdfAnnotation>
  onDeleteAnnotation: (annotationId: string) => void
}

export function PDFSidebar({
  file,
  currentPage,
  onPageChange,
  width,
  activeTab,
  onTabChange,
  annotations,
  selectedAnnotationId,
  onSelectAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
}: PDFSidebarProps) {
  const sidebarRef = useRef<HTMLDivElement>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftComment, setDraftComment] = useState('')
  const sortedAnnotations = useMemo(
    () => [...annotations].sort((left, right) =>
      left.pageNumber - right.pageNumber || left.createdAt.localeCompare(right.createdAt)),
    [annotations],
  )

  useEffect(() => {
    if (activeTab !== 'annotations' || !selectedAnnotationId) return
    sidebarRef.current
      ?.querySelector(`[data-annotation-id="${selectedAnnotationId}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeTab, selectedAnnotationId, sortedAnnotations])

  function beginEditing(annotation: PdfAnnotation) {
    setEditingId(annotation.id)
    setDraftComment(annotation.comment || '')
  }

  async function saveComment(annotation: PdfAnnotation) {
    if (annotation.type === 'comment' && !draftComment.trim()) return
    try {
      await onUpdateAnnotation(annotation.id, { comment: draftComment.trim() })
      setEditingId(null)
    } catch {
      // PDFViewer renders the mutation error and the editor remains open.
    }
  }

  return (
    <div ref={sidebarRef} className="border-r border-border flex-shrink-0 flex flex-col min-h-0" style={{ width }}>
      <Tabs
        value={activeTab}
        onValueChange={(value) => onTabChange(value as PDFSidebarTab)}
        className="flex flex-col flex-1 min-h-0"
      >
        <TabsList className="w-full rounded-none border-b flex-shrink-0">
          <TabsTrigger value="outline" className="flex-1 text-xs">Outline</TabsTrigger>
          <TabsTrigger value="thumbnails" className="flex-1 text-xs">Pages</TabsTrigger>
          <TabsTrigger value="annotations" className="flex-1 text-xs">
            Notes{annotations.length > 0 ? ` (${annotations.length})` : ''}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="outline" className="flex-1 min-h-0 overflow-hidden m-0 flex flex-col">
          <ScrollArea className="flex-1 min-h-0">
            <Document file={file}>
              <Outline
                className="[&_ul]:pl-4 [&_a]:block [&_a]:py-1 [&_a]:px-2 [&_a]:text-sm [&_a]:cursor-pointer [&_a]:rounded [&_a]:hover:bg-accent"
                onItemClick={({ pageNumber }: { pageNumber: number }) => onPageChange(pageNumber)}
              />
            </Document>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="thumbnails" className="flex-1 min-h-0 overflow-hidden m-0 flex flex-col">
          <ScrollArea className="flex-1 min-h-0">
            <div className="p-2 space-y-2">
              <ThumbnailList file={file} currentPage={currentPage} onPageChange={onPageChange} sidebarWidth={width} />
            </div>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="annotations" className="flex-1 min-h-0 overflow-hidden m-0 flex flex-col">
          <ScrollArea className="flex-1 min-h-0">
            <div className="space-y-2 p-2">
              {annotations.length === 0 && (
                <div className="px-3 py-8 text-center">
                  <Highlighter className="mx-auto mb-2 size-5 text-muted-foreground" />
                  <p className="text-xs font-medium">No annotations yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Select text in the PDF, then choose highlight, underline, or comment.
                  </p>
                </div>
              )}
              {sortedAnnotations.map((annotation) => {
                const selected = selectedAnnotationId === annotation.id
                const swatch = annotationSwatch(annotationColor(annotation))
                return (
                  <article
                    key={annotation.id}
                    data-annotation-id={annotation.id}
                    className={cn(
                      'cursor-pointer rounded-md border bg-background p-2.5 text-xs transition-colors hover:bg-muted/40',
                      selected && 'ring-2 ring-ring bg-muted/30',
                    )}
                    style={{ borderLeftWidth: 4, borderLeftColor: swatch }}
                    onClick={() => onSelectAnnotation(annotation)}
                  >
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 font-medium">
                          {annotation.type === 'highlight' && <Highlighter className="size-3" />}
                          {annotation.type === 'underline' && <Underline className="size-3" />}
                          {annotation.type === 'comment' && <MessageSquareText className="size-3" />}
                          <span>{annotationTypeLabel(annotation.type)}</span>
                          <span className="text-muted-foreground">· Page {annotation.pageNumber}</span>
                        </div>
                        {annotation.selectedText && (
                          <blockquote className="mt-2 border-l-2 pl-2 text-muted-foreground line-clamp-4">
                            {annotation.selectedText}
                          </blockquote>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={(event) => {
                          event.stopPropagation()
                          onDeleteAnnotation(annotation.id)
                        }}
                        title="Delete annotation"
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>

                    {editingId === annotation.id ? (
                      <div className="mt-2 space-y-1.5" onClick={(event) => event.stopPropagation()}>
                        <textarea
                          autoFocus
                          value={draftComment}
                          onChange={(event) => setDraftComment(event.target.value)}
                          onKeyDown={(event) => {
                            event.stopPropagation()
                            if (event.key === 'Escape') setEditingId(null)
                            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') void saveComment(annotation)
                          }}
                          className="min-h-20 w-full resize-y rounded-md border bg-background px-2 py-1.5 outline-none focus:ring-2 focus:ring-ring"
                          placeholder="Add a note…"
                        />
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon-xs" onClick={() => setEditingId(null)} title="Cancel">
                            <X className="size-3" />
                          </Button>
                          <Button
                            size="icon-xs"
                            title="Save note"
                            disabled={annotation.type === 'comment' && !draftComment.trim()}
                            onClick={() => void saveComment(annotation)}
                          >
                            <Check className="size-3" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={cn(
                          'mt-2 block w-full rounded px-1 py-1 text-left hover:bg-muted',
                          annotation.comment ? 'text-foreground' : 'italic text-muted-foreground',
                        )}
                        onClick={(event) => {
                          event.stopPropagation()
                          beginEditing(annotation)
                        }}
                      >
                        {annotation.comment || 'Add note…'}
                        <Pencil className="ml-1 inline size-2.5 opacity-60" />
                      </button>
                    )}

                    {selected && (
                      <div className="mt-2 flex items-center justify-between border-t pt-2" onClick={(event) => event.stopPropagation()}>
                        <div className="flex gap-1.5">
                          {ANNOTATION_COLORS.map((entry) => (
                            <button
                              key={entry.value}
                              type="button"
                              className="size-3.5 rounded-full border border-black/15"
                              style={{
                                backgroundColor: entry.swatch,
                                boxShadow: annotationColor(annotation) === entry.value ? '0 0 0 1px var(--background), 0 0 0 2px var(--foreground)' : undefined,
                              }}
                              title={`Change to ${entry.label.toLowerCase()}`}
                              aria-label={`Change to ${entry.label.toLowerCase()}`}
                              onClick={() => {
                                void onUpdateAnnotation(annotation.id, { color: entry.value }).catch(() => undefined)
                              }}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          {annotation.author || 'Local user'}
                        </span>
                      </div>
                    )}
                  </article>
                )
              })}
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
  const thumbnailWidth = Math.max(80, sidebarWidth - 32)

  return (
    <Document file={file} onLoadSuccess={({ numPages }) => setNumPages(numPages)}>
      {Array.from({ length: numPages }, (_, index) => index + 1).map((pageNumber) => (
        <button
          key={pageNumber}
          className={cn(
            'block w-full rounded border-2 transition-colors',
            currentPage === pageNumber
              ? 'border-primary'
              : 'border-transparent hover:border-muted-foreground/30',
          )}
          onClick={() => onPageChange(pageNumber)}
        >
          <Thumbnail pageNumber={pageNumber} width={thumbnailWidth} />
        </button>
      ))}
    </Document>
  )
}
