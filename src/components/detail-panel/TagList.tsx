interface TagListProps {
  tags?: Array<{ tag: string }>
}

export function TagList({ tags }: TagListProps) {
  if (!tags || tags.length === 0) return null

  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium text-muted-foreground uppercase">Tags</h3>
      <div className="flex flex-wrap gap-1">
        {tags.map((t, i) => (
          <span
            key={i}
            className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-secondary text-secondary-foreground"
          >
            {t.tag}
          </span>
        ))}
      </div>
    </div>
  )
}
