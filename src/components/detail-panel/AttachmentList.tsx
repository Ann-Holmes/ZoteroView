import { useQuery } from '@tanstack/react-query'
import { FileText, Globe, Link as LinkIcon } from 'lucide-react'
import { useZoteroClient } from '@/context/ZoteroContext'

interface AttachmentListProps {
  itemKey: string
}

export function AttachmentList({ itemKey }: AttachmentListProps) {
  const client = useZoteroClient()
  const { data: children } = useQuery({
    queryKey: ['items', itemKey, 'children'],
    queryFn: () => client.getItemChildren(itemKey),
    staleTime: 30_000,
  })

  if (!children || children.length === 0) return null

  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium text-muted-foreground uppercase">Attachments</h3>
      {children.map((child) => {
        const isPDF = child.data.contentType === 'application/pdf'
        const isSnapshot = child.data.linkMode === 'linked_file'
        return (
          <div key={child.key} className="flex items-center gap-1.5 text-sm text-primary/80">
            {isPDF ? (
              <FileText className="h-3.5 w-3.5 flex-shrink-0" />
            ) : isSnapshot ? (
              <Globe className="h-3.5 w-3.5 flex-shrink-0" />
            ) : (
              <LinkIcon className="h-3.5 w-3.5 flex-shrink-0" />
            )}
            <span className="truncate">
              {(child.data as Record<string, string>).title || (child.data as Record<string, string>).filename || 'Attachment'}
            </span>
          </div>
        )
      })}
    </div>
  )
}
