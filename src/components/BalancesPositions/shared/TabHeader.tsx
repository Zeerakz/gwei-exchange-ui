/**
 * Shared TabHeader Component
 * Eliminates duplication across all tab components
 * Used 7 times - now extracted to single source of truth
 */

import { memo } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RefreshCw } from "lucide-react"
import type { TabHeaderProps } from "../types"

export const TabHeader = memo(function TabHeader({
  title,
  badge,
  isLoading = false,
  onRefresh,
  showRefresh = true,
  disabled = false,
  icon,
}: TabHeaderProps) {
  return (
    <div className="sticky top-0 z-20 bg-card2 px-4 py-2 border-b border-border">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-white sm:text-base">
            {title}
          </h3>
          {icon && <div className="flex items-center">{icon}</div>}
          {badge && (
            <Badge variant={badge.variant || "secondary"} className="text-xs">
              {typeof badge.value === "number"
                ? badge.value >= 0
                  ? `+$${badge.value.toFixed(2)}`
                  : `$${badge.value.toFixed(2)}`
                : badge.value
              }
            </Badge>
          )}
        </div>
        {showRefresh && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading || disabled}
            className="self-end text-muted-foreground hover:text-white sm:self-auto"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        )}
      </div>
    </div>
  )
})
