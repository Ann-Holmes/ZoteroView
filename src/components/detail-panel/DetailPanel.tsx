import { useQuery } from '@tanstack/react-query'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { CreatorList } from './CreatorList'
import { TagList } from './TagList'
import { AttachmentList } from './AttachmentList'
import { useSelectedItem } from '@/context/SelectionContext'
import { useZoteroClient } from '@/context/ZoteroContext'

export function DetailPanel() {
  const { selectedItemKey } = useSelectedItem()
  const client = useZoteroClient()

  const { data: item, isLoading } = useQuery({
    queryKey: ['items', selectedItemKey, 'detail'],
    queryFn: () => client.getItem(selectedItemKey!),
    enabled: !!selectedItemKey,
    staleTime: 30_000,
  })

  if (!selectedItemKey) {
    return (
      <div className="flex items-center justify-center h-full p-4">
        <p className="text-sm text-muted-foreground">Select an item to view details</p>
      </div>
    )
  }

  if (isLoading) {
    return <div className="p-4 text-sm text-muted-foreground">Loading...</div>
  }

  if (!item) return null

  const fields = item.data as Record<string, unknown>
  const skipKeys = new Set([
    'key', 'itemType', 'creators', 'tags', 'relations', 'collections',
    'title', 'abstractNote', 'date', 'url', 'DOI',
    'dateAdded', 'dateModified', 'path', 'contentType', 'linkMode', 'filename',
  ])

  const otherFields = Object.entries(fields).filter(
    ([key, val]) => !skipKeys.has(key) && typeof val === 'string' && val.length > 0
  )

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        {/* Title */}
        <div>
          <h2 className="text-base font-semibold leading-tight">{item.data.title || '(Untitled)'}</h2>
          <p className="text-xs text-muted-foreground mt-1">{item.data.itemType}</p>
        </div>

        <Separator />

        {/* Abstract */}
        {item.data.abstractNote && (
          <div>
            <h3 className="text-xs font-medium text-muted-foreground uppercase mb-1">Abstract</h3>
            <p className="text-sm leading-relaxed">{item.data.abstractNote}</p>
          </div>
        )}

        {/* Creators */}
        <CreatorList creators={item.data.creators} />

        {/* Dynamic Fields */}
        {otherFields.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-muted-foreground uppercase">Details</h3>
            {otherFields.map(([key, val]) => (
              <div key={key}>
                <span className="text-xs text-muted-foreground capitalize">{key}</span>
                <p className="text-sm">{String(val)}</p>
              </div>
            ))}
          </div>
        )}

        <Separator />

        {/* Tags */}
        <TagList tags={item.data.tags} />

        <Separator />

        {/* Attachments */}
        <AttachmentList itemKey={item.key} />

        {/* URL */}
        {item.data.url && (
          <div>
            <h3 className="text-xs font-medium text-muted-foreground uppercase mb-1">URL</h3>
            <a
              href={item.data.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:underline break-all"
            >
              {item.data.url}
            </a>
          </div>
        )}

        {/* DOI */}
        {item.data.DOI && (
          <div>
            <span className="text-xs text-muted-foreground">DOI</span>
            <p className="text-sm">{item.data.DOI}</p>
          </div>
        )}
      </div>
    </ScrollArea>
  )
}
