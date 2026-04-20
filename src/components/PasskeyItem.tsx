import { Fingerprint, Trash2 } from "lucide-react"

import { Button } from "./ui/button"

interface PasskeyItemProps {
  name: string
  createdAt: Date
  onRemove: () => void
  isRemovable: boolean
}

export function PasskeyItem({
  name,
  createdAt,
  onRemove,
  isRemovable,
}: PasskeyItemProps) {
  const timeAgo = getRelativeTime(createdAt)

  return (
    <div className="flex items-center justify-between rounded-xl border border-border/50 bg-card3 p-3 transition-colors hover:border-border/80">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-500/10">
          <Fingerprint className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-medium">{name}</h3>
          <span className="text-[11px] text-muted-foreground">
            Added {timeAgo}
          </span>
        </div>
      </div>
      {isRemovable && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 flex-shrink-0 rounded-lg p-0 text-muted-foreground hover:bg-red-500/10 hover:text-red-400"
          onClick={onRemove}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  )
}

function getRelativeTime(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return "today"
  if (diffDays === 1) return "yesterday"
  if (diffDays < 7) return `${diffDays} days ago`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}
