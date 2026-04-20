/**
 * Shared LoadingOverlay Component
 * Eliminates duplication across all tab components
 * Consistent loading UX across the app
 */

import { memo } from "react"
import AppLoader from "@/components/AppLoader"
import type { LoadingOverlayProps } from "../types"

export const LoadingOverlay = memo(function LoadingOverlay({
  isLoading,
}: LoadingOverlayProps) {
  if (!isLoading) return null

  return (
    <div className="absolute inset-0 z-30 bg-card2/80 backdrop-blur-sm">
      <div className="sticky top-[50%] flex items-center justify-center -translate-y-1/2">
        <AppLoader
          visible={isLoading}
          variant="inline"
          size={48}
          backdropClassName="bg-transparent"
          autoHideOnWindowLoad={false}
          durationSec={1.2}
        />
      </div>
    </div>
  )
})
