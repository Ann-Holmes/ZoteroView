import type { ZoteroCreator } from '@/api/types'
import { formatCreatorName } from '@/lib/format'

interface CreatorListProps {
  creators?: ZoteroCreator[]
}

export function CreatorList({ creators }: CreatorListProps) {
  if (!creators || creators.length === 0) return null

  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium text-muted-foreground uppercase">Creators</h3>
      {creators.map((creator, i) => (
        <p key={i} className="text-sm">
          <span className="text-muted-foreground mr-1">{creator.creatorType}:</span>
          {formatCreatorName(creator)}
        </p>
      ))}
    </div>
  )
}
