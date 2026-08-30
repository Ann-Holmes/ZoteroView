import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { Document, pdfjs } from 'react-pdf'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PDFToolbar } from './PDFToolbar'
import type { ViewMode } from './PDFToolbar'
import { PDFSidebar } from './PDFSidebar'
import type { PDFSidebarTab } from './PDFSidebar'
import { PDFPage } from './PDFPage'
import { usePdfAnnotations } from './use-pdf-annotations'
import { useZoteroClient } from '@/context/ZoteroContext'
import { downloadPdf } from '@/lib/pdf-export'
import type { PdfAnnotation, PdfAnnotationColor, PdfAnnotationType } from '@/api/types'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const DEFAULT_SIDEBAR_WIDTH = 224
const MIN_SIDEBAR_WIDTH = 160
const MAX_SIDEBAR_WIDTH = 400

export function PDFViewer() {
  const { itemKey } = useParams<{ itemKey: string }>()
  const navigate = useNavigate()
  const client = useZoteroClient()

  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(1.0)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('scroll')
  const [annotationTool, setAnnotationTool] = useState<PdfAnnotationType | null>(null)
  const [annotationColor, setAnnotationColor] = useState<PdfAnnotationColor>('yellow')
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null)
  const [sidebarTab, setSidebarTab] = useState<PDFSidebarTab>('outline')
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem('pdf-sidebar-width')
    return saved ? Number(saved) : DEFAULT_SIDEBAR_WIDTH
  })

  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map())
  const isResizing = useRef(false)
  const {
    annotations,
    error: annotationError,
    createAnnotation,
    updateAnnotation,
    deleteAnnotation,
  } = usePdfAnnotations(itemKey)

  // Persist sidebar width
  useEffect(() => {
    localStorage.setItem('pdf-sidebar-width', String(sidebarWidth))
  }, [sidebarWidth])

  // Fetch item children to find PDF attachment
  const { data: children, isLoading } = useQuery({
    queryKey: ['items', itemKey, 'children'],
    queryFn: () => client.getItemChildren(itemKey!),
    enabled: !!itemKey,
  })

  const { data: item } = useQuery({
    queryKey: ['items', itemKey, 'detail'],
    queryFn: () => client.getItem(itemKey!),
    enabled: !!itemKey,
  })

  useEffect(() => {
    if (item) {
      document.title = item.data.title || 'ZoteroView'
      return () => { document.title = 'ZoteroView' }
    }
  }, [item])

  // Get PDF file URL from attachment's enclosure link
  const pdfAttachment = useMemo(() => {
    if (!children) return null
    return children.find(
      (c) => c.data.contentType === 'application/pdf',
    ) ?? null
  }, [children])

  const pdfFileUrl = pdfAttachment
    ? `/files/${encodeURIComponent(pdfAttachment.key)}`
    : null

  async function handleDownload() {
    if (!pdfFileUrl) return
    setIsDownloading(true)
    setDownloadError(null)
    try {
      const fallbackTitle = item?.data.title || 'document'
      const filename = String(pdfAttachment?.data.filename || `${fallbackTitle}.pdf`)
      await downloadPdf(client, pdfAttachment!.key, filename)
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'PDF download failed')
    } finally {
      setIsDownloading(false)
    }
  }

  // Track current page during continuous scroll
  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current
    if (!container || viewMode !== 'scroll') return
    const scrollTop = container.scrollTop
    const viewportCenter = scrollTop + container.clientHeight / 2

    let closestPage = 1
    let closestDist = Infinity
    pageRefs.current.forEach((el, page) => {
      const pageCenter = el.offsetTop + el.offsetHeight / 2
      const dist = Math.abs(pageCenter - viewportCenter)
      if (dist < closestDist) {
        closestDist = dist
        closestPage = page
      }
    })
    setCurrentPage(closestPage)
  }, [viewMode])

  // Page change: update state and optionally scroll
  function handlePageChange(page: number) {
    setCurrentPage(page)
    if (viewMode === 'scroll') {
      const el = pageRefs.current.get(page)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  function handleAnnotationCreated(annotation: PdfAnnotation) {
    setSelectedAnnotationId(annotation.id)
    setSidebarOpen(true)
    setSidebarTab('annotations')
  }

  function handleSelectAnnotation(annotation: PdfAnnotation) {
    setSelectedAnnotationId(annotation.id)
    setSidebarOpen(true)
    setSidebarTab('annotations')
    handlePageChange(annotation.pageNumber)
  }

  // Sidebar resize
  function handleResizeMouseDown(e: React.MouseEvent) {
    e.preventDefault()
    isResizing.current = true
    const startX = e.clientX
    const startWidth = sidebarWidth

    function onMouseMove(e: MouseEvent) {
      if (!isResizing.current) return
      const delta = e.clientX - startX
      setSidebarWidth(Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, startWidth + delta)))
    }

    function onMouseUp() {
      isResizing.current = false
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  // Keep browser zoom gestures inside the PDF surface and apply them to the document.
  useEffect(() => {
    function handleWheel(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey) return
      if (!(e.target instanceof Element) || !e.target.closest('[data-pdf-zoom-surface]')) return

      e.preventDefault()
      const pixelDelta = e.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? e.deltaY * 16
        : e.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? e.deltaY * 100
          : e.deltaY
      const boundedDelta = Math.max(-100, Math.min(100, pixelDelta))
      const zoomFactor = Math.exp(-boundedDelta * 0.002)
      setScale((current) => Math.min(3, Math.max(0.3, current * zoomFactor)))
    }

    const el = viewerRef.current
    if (!el) return
    el.addEventListener('wheel', handleWheel, { passive: false, capture: true })
    return () => el.removeEventListener('wheel', handleWheel, { capture: true })
  }, [pdfFileUrl])

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        setScale((s) => Math.min(3, s + 0.1))
      } else if (e.key === '-') {
        e.preventDefault()
        setScale((s) => Math.max(0.3, s - 0.1))
      } else if (e.key === 'Escape') {
        navigate('/')
      } else if (viewMode === 'single') {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault()
          setCurrentPage((p) => Math.max(1, p - 1))
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault()
          setCurrentPage((p) => Math.min(numPages, p + 1))
        }
      } else {
        const container = scrollContainerRef.current
        if (!container) return
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault()
          container.scrollBy({ top: -300, behavior: 'smooth' })
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault()
          container.scrollBy({ top: 300, behavior: 'smooth' })
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [numPages, navigate, viewMode])

  if (isLoading) return <div className="flex items-center justify-center h-full">Loading...</div>
  if (!pdfFileUrl) return <div className="flex items-center justify-center h-full text-muted-foreground">No PDF attachment found</div>

  return (
    <div ref={viewerRef} className="flex flex-col h-full">
      <PDFToolbar
        currentPage={currentPage}
        numPages={numPages}
        scale={scale}
        viewMode={viewMode}
        onPageChange={handlePageChange}
        onZoomIn={() => setScale((s) => Math.min(3, s + 0.1))}
        onZoomOut={() => setScale((s) => Math.max(0.3, s - 0.1))}
        onBack={() => navigate('/')}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        onViewModeChange={setViewMode}
        annotationTool={annotationTool}
        onAnnotationToolChange={setAnnotationTool}
        annotationColor={annotationColor}
        onAnnotationColorChange={setAnnotationColor}
        onDownload={() => void handleDownload()}
        isDownloading={isDownloading}
      />
      {(annotationError || downloadError) && (
        <div className="border-b border-destructive/20 bg-destructive/10 px-3 py-1 text-xs text-destructive">
          {downloadError || (annotationError instanceof Error
            ? annotationError.message
            : 'Annotations could not be loaded or saved')}
        </div>
      )}
      <div className="flex flex-1 overflow-hidden min-h-0">
        {sidebarOpen && (
          <>
            <PDFSidebar
              file={pdfFileUrl}
              currentPage={currentPage}
              onPageChange={handlePageChange}
              width={sidebarWidth}
              activeTab={sidebarTab}
              onTabChange={setSidebarTab}
              annotations={annotations}
              selectedAnnotationId={selectedAnnotationId}
              onSelectAnnotation={handleSelectAnnotation}
              onUpdateAnnotation={(annotationId, update) => updateAnnotation({ annotationId, update })}
              onDeleteAnnotation={(annotationId) => {
                if (selectedAnnotationId === annotationId) setSelectedAnnotationId(null)
                void deleteAnnotation(annotationId).catch(() => undefined)
              }}
            />
            <div
              className="w-1 cursor-col-resize hover:bg-primary/20 active:bg-primary/30 flex-shrink-0"
              onMouseDown={handleResizeMouseDown}
            />
          </>
        )}
        {viewMode === 'scroll' ? (
          <div
            ref={scrollContainerRef}
            data-pdf-zoom-surface
            className="flex-1 overflow-y-auto"
            onScroll={handleScroll}
          >
            <div className="flex flex-col items-center p-4 gap-4">
              <Document file={pdfFileUrl} onLoadSuccess={({ numPages }) => setNumPages(numPages)}>
                {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
                  <div
                    key={pageNum}
                    ref={(el) => {
                      if (el) pageRefs.current.set(pageNum, el)
                    }}
                  >
                    <PDFPage
                      itemKey={itemKey!}
                      pageNumber={pageNum}
                      scale={scale}
                      tool={annotationTool}
                      color={annotationColor}
                      annotations={annotations}
                      selectedAnnotationId={selectedAnnotationId}
                      onCreateAnnotation={createAnnotation}
                      onAnnotationCreated={handleAnnotationCreated}
                      onSelectAnnotation={handleSelectAnnotation}
                    />
                  </div>
                ))}
              </Document>
            </div>
          </div>
        ) : (
          <div data-pdf-zoom-surface className="flex-1 overflow-auto flex items-center justify-center p-4 bg-muted/30">
            <Document file={pdfFileUrl} onLoadSuccess={({ numPages }) => setNumPages(numPages)}>
              <PDFPage
                itemKey={itemKey!}
                pageNumber={currentPage}
                scale={scale}
                tool={annotationTool}
                color={annotationColor}
                annotations={annotations}
                selectedAnnotationId={selectedAnnotationId}
                onCreateAnnotation={createAnnotation}
                onAnnotationCreated={handleAnnotationCreated}
                onSelectAnnotation={handleSelectAnnotation}
              />
            </Document>
          </div>
        )}
      </div>
    </div>
  )
}
