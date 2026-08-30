import type { PdfAnnotation, PdfAnnotationColor, PdfAnnotationType } from '@/api/types'

export const ANNOTATION_COLORS: Array<{
  value: PdfAnnotationColor
  label: string
  swatch: string
}> = [
  { value: 'yellow', label: 'Yellow', swatch: '#facc15' },
  { value: 'red', label: 'Red', swatch: '#f87171' },
  { value: 'green', label: 'Green', swatch: '#4ade80' },
  { value: 'blue', label: 'Blue', swatch: '#60a5fa' },
  { value: 'purple', label: 'Purple', swatch: '#c084fc' },
]

export function annotationColor(annotation: Pick<PdfAnnotation, 'type' | 'color'>) {
  return annotation.color || (annotation.type === 'comment' ? 'blue' : 'yellow')
}

export function annotationSwatch(color: PdfAnnotationColor) {
  return ANNOTATION_COLORS.find((entry) => entry.value === color)?.swatch || '#facc15'
}

export function annotationTypeLabel(type: PdfAnnotationType) {
  return ({ highlight: 'Highlight', underline: 'Underline', comment: 'Comment' })[type]
}
