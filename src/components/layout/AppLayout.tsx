import { useState, useCallback, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface AppLayoutProps {
  collectionTree: ReactNode
  mainContent: ReactNode
  detailPanel: ReactNode | null
  showDetailPanel: boolean
  showCollectionTree: boolean
}

export function AppLayout({
  collectionTree,
  mainContent,
  detailPanel,
  showDetailPanel,
  showCollectionTree,
}: AppLayoutProps) {
  const [leftWidth, setLeftWidth] = useState(240)
  const [rightWidth, setRightWidth] = useState(320)
  const [isDragging, setIsDragging] = useState<'left' | 'right' | null>(null)

  const handleMouseDown = useCallback((panel: 'left' | 'right') => {
    return (e: React.MouseEvent) => {
      e.preventDefault()
      setIsDragging(panel)
    }
  }, [])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return
    if (isDragging === 'left') {
      setLeftWidth(Math.max(160, Math.min(500, e.clientX)))
    } else {
      setRightWidth(Math.max(240, Math.min(600, window.innerWidth - e.clientX)))
    }
  }, [isDragging])

  const handleMouseUp = useCallback(() => {
    setIsDragging(null)
  }, [])

  return (
    <div
      className="flex flex-col h-screen bg-background text-foreground"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div className={cn('flex flex-1 overflow-hidden')}>
        {/* Left Panel - Collection Tree */}
        {showCollectionTree && (
          <>
            <div
              className="border-r border-border overflow-hidden flex flex-col"
              style={{ width: leftWidth, flexShrink: 0 }}
            >
              {collectionTree}
            </div>
            <div
              className="w-1 cursor-col-resize hover:bg-accent transition-colors flex-shrink-0"
              onMouseDown={handleMouseDown('left')}
            />
          </>
        )}

        {/* Center Panel - Item Table / PDF Viewer */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {mainContent}
        </div>

        {/* Right Panel - Detail */}
        {showDetailPanel && detailPanel && (
          <>
            <div
              className="w-1 cursor-col-resize hover:bg-accent transition-colors flex-shrink-0"
              onMouseDown={handleMouseDown('right')}
            />
            <div
              className="border-l border-border overflow-hidden flex flex-col flex-shrink-0"
              style={{ width: rightWidth }}
            >
              {detailPanel}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
