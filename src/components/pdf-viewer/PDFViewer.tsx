import { useState, useEffect, useMemo } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ScrollArea } from '@/components/ui/scroll-area'
import { PDFToolbar } from './PDFToolbar'
import { PDFSidebar } from './PDFSidebar'
import { useZoteroClient } from '@/context/ZoteroContext'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

export function PDFViewer() {
  const { itemKey } = useParams<{ itemKey: string }>()
  const navigate = useNavigate()
  const client = useZoteroClient()

  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(1.0)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Fetch item children to find PDF attachment
  const { data: children, isLoading } = useQuery({
    queryKey: ['items', itemKey, 'children'],
    queryFn: () => client.getItemChildren(itemKey!),
    enabled: !!itemKey,
  })

  // Get PDF file URL from attachment's enclosure link
  const pdfFileUrl = useMemo(() => {
    if (!children) return null
    const pdfAttachment = children.find(
      (c) => c.data.contentType === 'application/pdf'
    )
    if (!pdfAttachment?.links?.enclosure?.href) return null
    const fileHref = pdfAttachment.links.enclosure.href
    return `/local-file?path=${encodeURIComponent(fileHref)}`
  }, [children])

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        setCurrentPage((p) => Math.max(1, p - 1))
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        setCurrentPage((p) => Math.min(numPages, p + 1))
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        setScale((s) => Math.min(3, s + 0.1))
      } else if (e.key === '-') {
        e.preventDefault()
        setScale((s) => Math.max(0.3, s - 0.1))
      } else if (e.key === 'Escape') {
        navigate('/')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [numPages, navigate])

  if (isLoading) return <div className="flex items-center justify-center h-full">Loading...</div>
  if (!pdfFileUrl) return <div className="flex items-center justify-center h-full text-muted-foreground">No PDF attachment found</div>

  return (
    <div className="flex flex-col h-full">
      <PDFToolbar
        currentPage={currentPage}
        numPages={numPages}
        scale={scale}
        onPageChange={setCurrentPage}
        onZoomIn={() => setScale((s) => Math.min(3, s + 0.1))}
        onZoomOut={() => setScale((s) => Math.max(0.3, s - 0.1))}
        onBack={() => navigate('/')}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      />
      <div className="flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <PDFSidebar
            file={pdfFileUrl}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
          />
        )}
        <ScrollArea className="flex-1 flex justify-center p-4">
          <Document file={pdfFileUrl} onLoadSuccess={({ numPages }) => setNumPages(numPages)}>
            <Page pageNumber={currentPage} scale={scale} />
          </Document>
        </ScrollArea>
      </div>
    </div>
  )
}
