import { useMemo, useRef } from 'react'
import { MessageSquareText } from 'lucide-react'
import { Page } from 'react-pdf'
import type {
  NewPdfAnnotation,
  PdfAnnotation,
  PdfAnnotationRect,
  PdfAnnotationType,
} from '@/api/types'

interface PDFPageProps {
  itemKey: string
  pageNumber: number
  scale: number
  tool: PdfAnnotationType | null
  annotations: PdfAnnotation[]
  onCreateAnnotation: (annotation: NewPdfAnnotation) => Promise<PdfAnnotation>
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value))
}

export function PDFPage({
  itemKey,
  pageNumber,
  scale,
  tool,
  annotations,
  onCreateAnnotation,
}: PDFPageProps) {
  const pageRef = useRef<HTMLDivElement>(null)
  const pageAnnotations = useMemo(
    () => annotations.filter((annotation) => annotation.pageNumber === pageNumber),
    [annotations, pageNumber],
  )

  async function handleSelection() {
    if (!tool || !pageRef.current) return
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return
    if (!selection.anchorNode || !pageRef.current.contains(selection.anchorNode)) return

    const pageBounds = pageRef.current.getBoundingClientRect()
    if (pageBounds.width === 0 || pageBounds.height === 0) return

    const rects: PdfAnnotationRect[] = Array.from(selection.getRangeAt(0).getClientRects())
      .map((rect) => {
        const left = Math.max(rect.left, pageBounds.left)
        const top = Math.max(rect.top, pageBounds.top)
        const right = Math.min(rect.right, pageBounds.right)
        const bottom = Math.min(rect.bottom, pageBounds.bottom)
        return {
          x: clamp((left - pageBounds.left) / pageBounds.width),
          y: clamp((top - pageBounds.top) / pageBounds.height),
          width: clamp((right - left) / pageBounds.width),
          height: clamp((bottom - top) / pageBounds.height),
        }
      })
      .filter((rect) => rect.width > 0 && rect.height > 0)

    if (rects.length === 0) return
    const selectedText = selection.toString().trim()
    let comment: string | undefined
    if (tool === 'comment') {
      const enteredComment = window.prompt('Add a comment for this selection:')?.trim()
      if (!enteredComment) return
      comment = enteredComment
    }

    await onCreateAnnotation({
      itemKey,
      pageNumber,
      type: tool,
      rects,
      selectedText,
      comment,
    })
    selection.removeAllRanges()
  }

  return (
    <div
      ref={pageRef}
      className="relative shadow-sm"
      onMouseUp={() => void handleSelection()}
    >
      <Page pageNumber={pageNumber} scale={scale} />
      <div className="absolute inset-0 z-10 pointer-events-none" aria-hidden="true">
        {pageAnnotations.flatMap((annotation) =>
          annotation.rects.map((rect, index) => (
            <span
              key={`${annotation.id}-${index}`}
              className={
                annotation.type === 'highlight'
                  ? 'absolute bg-yellow-300/45 mix-blend-multiply'
                  : annotation.type === 'underline'
                    ? 'absolute border-b-2 border-red-500'
                    : 'absolute bg-sky-300/25 border-b border-sky-500'
              }
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.width * 100}%`,
                height: `${rect.height * 100}%`,
              }}
            />
          )),
        )}
        {pageAnnotations
          .filter((annotation) => annotation.type === 'comment')
          .map((annotation) => {
            const anchor = annotation.rects[annotation.rects.length - 1]
            if (!anchor) return null
            return (
              <span
                key={`${annotation.id}-marker`}
                className="absolute flex size-5 items-center justify-center rounded-full bg-sky-600 text-white shadow"
                style={{
                  left: `min(calc(${(anchor.x + anchor.width) * 100}% + 2px), calc(100% - 20px))`,
                  top: `${anchor.y * 100}%`,
                }}
                title={annotation.comment}
              >
                <MessageSquareText className="size-3" />
              </span>
            )
          })}
      </div>
    </div>
  )
}
