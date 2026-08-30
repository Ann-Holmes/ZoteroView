import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Highlighter, MessageSquareText, Underline, X } from 'lucide-react'
import { Page } from 'react-pdf'
import { ANNOTATION_COLORS, annotationColor, annotationSwatch } from './annotation-style'
import type {
  NewPdfAnnotation,
  PdfAnnotation,
  PdfAnnotationColor,
  PdfAnnotationRect,
  PdfAnnotationType,
} from '@/api/types'

interface PDFPageProps {
  itemKey: string
  pageNumber: number
  scale: number
  tool: PdfAnnotationType | null
  color: PdfAnnotationColor
  annotations: PdfAnnotation[]
  selectedAnnotationId: string | null
  onCreateAnnotation: (annotation: NewPdfAnnotation) => Promise<PdfAnnotation>
  onAnnotationCreated: (annotation: PdfAnnotation) => void
  onSelectAnnotation: (annotation: PdfAnnotation) => void
}

interface PendingSelection {
  rects: PdfAnnotationRect[]
  selectedText: string
  left: number
  top: number
  color: PdfAnnotationColor
  composingComment: boolean
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value))
}

export function PDFPage({
  itemKey,
  pageNumber,
  scale,
  tool,
  color,
  annotations,
  selectedAnnotationId,
  onCreateAnnotation,
  onAnnotationCreated,
  onSelectAnnotation,
}: PDFPageProps) {
  const pageRef = useRef<HTMLDivElement>(null)
  const annotationControlsRef = useRef<HTMLDivElement>(null)
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null)
  const [comment, setComment] = useState('')
  const pageAnnotations = useMemo(
    () => annotations.filter((annotation) => annotation.pageNumber === pageNumber),
    [annotations, pageNumber],
  )

  function clearBrowserSelection() {
    window.getSelection()?.removeAllRanges()
  }

  function cancelPendingSelection() {
    setPendingSelection(null)
    setComment('')
    clearBrowserSelection()
  }

  useEffect(() => {
    if (!pendingSelection) return

    function dismiss() {
      setPendingSelection(null)
      setComment('')
      window.getSelection()?.removeAllRanges()
    }

    function dismissOnOutsidePointer(event: PointerEvent) {
      const target = event.target
      if (target instanceof Node && annotationControlsRef.current?.contains(target)) return
      dismiss()
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      dismiss()
    }

    document.addEventListener('pointerdown', dismissOnOutsidePointer, true)
    document.addEventListener('keydown', dismissOnEscape, true)
    return () => {
      document.removeEventListener('pointerdown', dismissOnOutsidePointer, true)
      document.removeEventListener('keydown', dismissOnEscape, true)
    }
  }, [pendingSelection])

  async function createFromSelection(
    selection: PendingSelection,
    type: PdfAnnotationType,
    enteredComment?: string,
  ) {
    try {
      const annotation = await onCreateAnnotation({
        itemKey,
        pageNumber,
        type,
        color: selection.color,
        rects: selection.rects,
        selectedText: selection.selectedText,
        ...(enteredComment ? { comment: enteredComment } : {}),
      })
      onAnnotationCreated(annotation)
      cancelPendingSelection()
    } catch {
      // PDFViewer renders the mutation error; expose the palette for retry.
      setPendingSelection(selection)
    }
  }

  async function handleSelection(event: React.MouseEvent) {
    if (event.target instanceof Element && event.target.closest('[data-annotation-control]')) return
    if (!pageRef.current) return
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return
    if (
      !selection.anchorNode
      || !selection.focusNode
      || !pageRef.current.contains(selection.anchorNode)
      || !pageRef.current.contains(selection.focusNode)
    ) return

    const pageBounds = pageRef.current.getBoundingClientRect()
    if (pageBounds.width === 0 || pageBounds.height === 0) return
    const clientRects = Array.from(selection.getRangeAt(0).getClientRects())
    const rects: PdfAnnotationRect[] = clientRects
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
    const selectedText = selection.toString().trim()
    const anchor = clientRects[clientRects.length - 1]
    if (rects.length === 0 || !selectedText || !anchor) return

    const paletteHalfWidth = 136
    const idealLeft = anchor.right - pageBounds.left
    const fittedLeft = pageBounds.width <= paletteHalfWidth * 2
      ? pageBounds.width / 2
      : Math.max(paletteHalfWidth, Math.min(pageBounds.width - paletteHalfWidth, idealLeft))
    const draft: PendingSelection = {
      rects,
      selectedText,
      left: fittedLeft,
      top: Math.max(12, Math.min(pageBounds.height - 12, anchor.bottom - pageBounds.top + 8)),
      color,
      composingComment: tool === 'comment',
    }
    setComment('')

    if (tool === 'highlight' || tool === 'underline') {
      await createFromSelection(draft, tool)
    } else {
      setPendingSelection(draft)
    }
  }

  return (
    <div
      ref={pageRef}
      className="relative shadow-sm"
      onMouseUp={(event) => void handleSelection(event)}
    >
      <Page pageNumber={pageNumber} scale={scale} />
      <div className="absolute inset-0 z-10 pointer-events-none" aria-label={`Annotations on page ${pageNumber}`}>
        {pendingSelection?.rects.map((rect, index) => {
          const swatch = annotationSwatch(pendingSelection.color)
          return (
            <span
              key={`pending-${index}`}
              className="absolute rounded-[1px]"
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.width * 100}%`,
                height: `${rect.height * 100}%`,
                backgroundColor: `${swatch}59`,
                boxShadow: `inset 0 -1px 0 ${swatch}`,
                mixBlendMode: 'multiply',
              }}
            />
          )
        })}
        {pageAnnotations.flatMap((annotation) => {
          const swatch = annotationSwatch(annotationColor(annotation))
          return annotation.rects.map((rect, index) => (
            <button
              type="button"
              key={`${annotation.id}-${index}`}
              className="pointer-events-auto absolute cursor-pointer rounded-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.width * 100}%`,
                height: `${rect.height * 100}%`,
                backgroundColor: annotation.type === 'underline' ? 'transparent' : `${swatch}${annotation.type === 'highlight' ? '73' : '33'}`,
                borderBottom: annotation.type === 'underline' ? `2px solid ${swatch}` : annotation.type === 'comment' ? `1px solid ${swatch}` : undefined,
                boxShadow: selectedAnnotationId === annotation.id ? `0 0 0 2px ${swatch}` : undefined,
                mixBlendMode: annotation.type === 'highlight' ? 'multiply' : undefined,
              }}
              title={annotation.comment || annotation.selectedText || 'Annotation'}
              aria-label={`${annotation.type} annotation`}
              onClick={() => onSelectAnnotation(annotation)}
            />
          ))
        })}
        {pageAnnotations
          .filter((annotation) => annotation.type === 'comment')
          .map((annotation) => {
            const anchor = annotation.rects[annotation.rects.length - 1]
            if (!anchor) return null
            const swatch = annotationSwatch(annotationColor(annotation))
            return (
              <button
                type="button"
                key={`${annotation.id}-marker`}
                className="pointer-events-auto absolute flex size-5 items-center justify-center rounded-full text-white shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                style={{
                  left: `min(calc(${(anchor.x + anchor.width) * 100}% + 2px), calc(100% - 20px))`,
                  top: `${anchor.y * 100}%`,
                  backgroundColor: swatch,
                }}
                title={annotation.comment}
                aria-label="Open comment"
                onClick={() => onSelectAnnotation(annotation)}
              >
                <MessageSquareText className="size-3" />
              </button>
            )
          })}
      </div>

      {pendingSelection && (
        <div
          ref={annotationControlsRef}
          data-annotation-control
          className="absolute z-30 -translate-x-1/2 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-xl"
          style={{ left: pendingSelection.left, top: pendingSelection.top }}
          onMouseDown={(event) => event.preventDefault()}
        >
          {pendingSelection.composingComment ? (
            <div className="w-64 space-y-2 p-1" onMouseDown={(event) => event.stopPropagation()}>
              <p className="line-clamp-2 text-xs text-muted-foreground">“{pendingSelection.selectedText}”</p>
              <textarea
                autoFocus
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                onKeyDown={(event) => {
                  event.stopPropagation()
                  if (event.key === 'Escape') cancelPendingSelection()
                  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && comment.trim()) {
                    void createFromSelection(pendingSelection, 'comment', comment.trim())
                  }
                }}
                className="min-h-20 w-full resize-y rounded-md border bg-background px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                placeholder="Add a comment…"
              />
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">Ctrl/⌘ + Enter to save</span>
                <div className="flex gap-1">
                  <button type="button" className="rounded p-1 hover:bg-muted" title="Cancel" onClick={cancelPendingSelection}>
                    <X className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="rounded bg-primary p-1 text-primary-foreground disabled:opacity-40"
                    title="Save comment"
                    disabled={!comment.trim()}
                    onClick={() => void createFromSelection(pendingSelection, 'comment', comment.trim())}
                  >
                    <Check className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button type="button" className="rounded-md p-1.5 hover:bg-muted" title="Highlight" onClick={() => void createFromSelection(pendingSelection, 'highlight')}>
                <Highlighter className="size-4" />
              </button>
              <button type="button" className="rounded-md p-1.5 hover:bg-muted" title="Underline" onClick={() => void createFromSelection(pendingSelection, 'underline')}>
                <Underline className="size-4" />
              </button>
              <button
                type="button"
                className="rounded-md p-1.5 hover:bg-muted"
                title="Add comment"
                onClick={() => setPendingSelection((current) => current && ({ ...current, composingComment: true }))}
              >
                <MessageSquareText className="size-4" />
              </button>
              <span className="mx-0.5 h-5 w-px bg-border" />
              {ANNOTATION_COLORS.map((entry) => (
                <button
                  key={entry.value}
                  type="button"
                  className="size-3.5 rounded-full border border-black/15"
                  style={{
                    backgroundColor: entry.swatch,
                    boxShadow: pendingSelection.color === entry.value ? '0 0 0 2px var(--background), 0 0 0 3px var(--foreground)' : undefined,
                  }}
                  title={entry.label}
                  aria-label={entry.label}
                  onClick={() => setPendingSelection((current) => current && ({ ...current, color: entry.value }))}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
