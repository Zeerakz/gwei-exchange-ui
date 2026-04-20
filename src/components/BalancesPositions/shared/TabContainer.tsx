/**
 * Shared TabContainer Component
 * Wraps tab content with consistent header, loading, and error states
 * Industrial-grade container pattern
 */

import { memo, ReactNode } from "react"
import { TabHeader } from "./TabHeader"
import { LoadingOverlay } from "./LoadingOverlay"
import { EmptyState } from "@/components/EmptyState"
import type { TabHeaderProps, EmptyStateConfig } from "../types"

interface TabContainerProps {
  header: TabHeaderProps
  isLoading: boolean
  isEmpty: boolean
  emptyState: EmptyStateConfig
  error?: string | null
  children: ReactNode
}

export const TabContainer = memo(function TabContainer({
  header,
  isLoading,
  isEmpty,
  emptyState,
  error,
  children,
}: TabContainerProps) {
  return (
    <div className="relative">
      <TabHeader {...header} />

      {error && (
        <div className="mx-4 mb-4 rounded-lg bg-yellow-500/10 px-4 py-2 text-sm text-yellow-500">
          {error}
        </div>
      )}

      <div className="relative">
        <LoadingOverlay isLoading={isLoading} />

        {isEmpty ? (
          <EmptyState
            title={emptyState.title}
            description={emptyState.description}
            icon={emptyState.icon}
            action={emptyState.actionLabel && emptyState.onAction ? {
              label: emptyState.actionLabel,
              onClick: emptyState.onAction
            } : undefined}
          />
        ) : (
          children
        )}
      </div>
    </div>
  )
})
