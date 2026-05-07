import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PDFToolbar } from './PDFToolbar'
import type { ViewMode } from './PDFToolbar'
import { PDFSidebar } from './PDFSidebar'
import { useZoteroClient } from '@/context/ZoteroContext'
import { zoteroFilePathToLocal } from '@/lib/format'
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
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem('pdf-sidebar-width')
    return saved ? Number(saved) : DEFAULT_SIDEBAR_WIDTH
  })

  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map())
  const isResizing = useRef(false)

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
  const pdfFileUrl = useMemo(() => {
    if (!children) return null
    const pdfAttachment = children.find(
      (c) => c.data.contentType === 'application/pdf',
    )
    if (!pdfAttachment?.links?.enclosure?.href) return null
    const fileHref = pdfAttachment.links.enclosure.href
    return zoteroFilePathToLocal(fileHref)
  }, [children])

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

  // Touchpad pinch-to-zoom (ctrl+wheel) — use capture phase to beat browser default
  useEffect(() => {
    function handleWheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const delta = -e.deltaY * 0.005
        setScale((s) => Math.min(3, Math.max(0.3, s + delta)))
      }
    }
    // Attach to the outermost viewer container to catch all wheel events
    const el = scrollContainerRef.current?.closest('.flex.flex-col.h-full')
    if (!el) return
    el.addEventListener('wheel', handleWheel as EventListener, { passive: false, capture: true })
    return () => el.removeEventListener('wheel', handleWheel as EventListener, { capture: true })
  }, [])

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
    <div className="flex flex-col h-full">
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
      />
      <div className="flex flex-1 overflow-hidden min-h-0">
        {sidebarOpen && (
          <>
            <PDFSidebar
              file={pdfFileUrl}
              currentPage={currentPage}
              onPageChange={handlePageChange}
              width={sidebarWidth}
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
                    <Page pageNumber={pageNum} scale={scale} />
                  </div>
                ))}
              </Document>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-auto flex items-center justify-center p-4 bg-muted/30">
            <Document file={pdfFileUrl} onLoadSuccess={({ numPages }) => setNumPages(numPages)}>
              <Page pageNumber={currentPage} scale={scale} />
            </Document>
          </div>
        )}
      </div>
    </div>
  )
}
