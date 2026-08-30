import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useZoteroClient } from '@/context/ZoteroContext'
import type { NewPdfAnnotation, UpdatePdfAnnotation } from '@/api/types'

export function usePdfAnnotations(itemKey: string | undefined) {
  const client = useZoteroClient()
  const queryClient = useQueryClient()
  const queryKey = ['annotations', itemKey]

  const query = useQuery({
    queryKey,
    queryFn: () => client.getAnnotations(itemKey!),
    enabled: !!itemKey,
  })

  const createMutation = useMutation({
    mutationFn: (annotation: NewPdfAnnotation) => client.createAnnotation(annotation),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  const deleteMutation = useMutation({
    mutationFn: (annotationId: string) => client.deleteAnnotation(annotationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ annotationId, update }: { annotationId: string; update: UpdatePdfAnnotation }) =>
      client.updateAnnotation(annotationId, update),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  return {
    annotations: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error || createMutation.error || updateMutation.error || deleteMutation.error,
    createAnnotation: createMutation.mutateAsync,
    updateAnnotation: updateMutation.mutateAsync,
    deleteAnnotation: deleteMutation.mutateAsync,
  }
}
