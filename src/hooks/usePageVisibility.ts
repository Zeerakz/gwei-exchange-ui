'use client'

/**
 * Page Visibility Hook
 *
 * Tracks whether the page/tab is visible to the user.
 * Used to pause polling and reduce WebSocket activity when tab is inactive.
 *
 * Benefits:
 * - Reduces unnecessary network requests when tab not visible
 * - Saves battery on mobile devices
 * - Reduces server load
 */

import { useState, useEffect, useCallback } from 'react'

/**
 * Hook to track page visibility
 *
 * Uses consistent initial value (true) for both server and client
 * to prevent hydration mismatch.
 */
export function usePageVisibility(): boolean {
  // Always start with true to match SSR and prevent hydration mismatch
  const [isVisible, setIsVisible] = useState(true)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
    // Set actual visibility state after mount
    setIsVisible(document.visibilityState === 'visible')

    const handleVisibilityChange = () => {
      const visible = document.visibilityState === 'visible'
      setIsVisible(visible)
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  // During SSR and initial hydration, return true
  return isMounted ? isVisible : true
}

/**
 * Hook to track page visibility with callback
 */
export function usePageVisibilityCallback(
  onVisible?: () => void,
  onHidden?: () => void
): boolean {
  const isVisible = usePageVisibility()

  useEffect(() => {
    if (isVisible) {
      onVisible?.()
    } else {
      onHidden?.()
    }
  }, [isVisible, onVisible, onHidden])

  return isVisible
}

/**
 * Hook for visibility-aware data fetching
 *
 * Returns true if data should be fetched (visible or first load)
 */
export function useShouldFetch(): {
  shouldFetch: boolean
  isVisible: boolean
  lastVisibleAt: number
} {
  const isVisible = usePageVisibility()
  const [lastVisibleAt, setLastVisibleAt] = useState(Date.now())
  const [hasBeenVisible, setHasBeenVisible] = useState(true)

  useEffect(() => {
    if (isVisible) {
      setLastVisibleAt(Date.now())
      setHasBeenVisible(true)
    }
  }, [isVisible])

  // Should fetch if:
  // 1. Page is visible, OR
  // 2. Has never been visible (initial load)
  const shouldFetch = isVisible || !hasBeenVisible

  return {
    shouldFetch,
    isVisible,
    lastVisibleAt
  }
}

/**
 * Hook to run effect only when page is visible
 */
export function useVisibleEffect(
  effect: () => void | (() => void),
  deps: React.DependencyList = []
): void {
  const isVisible = usePageVisibility()

  useEffect(() => {
    if (!isVisible) return

    return effect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible, ...deps])
}

/**
 * Hook to track how long page has been hidden
 */
export function useHiddenDuration(): number {
  const isVisible = usePageVisibility()
  const [hiddenAt, setHiddenAt] = useState<number | null>(null)
  const [hiddenDuration, setHiddenDuration] = useState(0)

  useEffect(() => {
    if (!isVisible && hiddenAt === null) {
      // Page just became hidden
      setHiddenAt(Date.now())
    } else if (isVisible && hiddenAt !== null) {
      // Page just became visible
      setHiddenDuration(Date.now() - hiddenAt)
      setHiddenAt(null)
    }
  }, [isVisible, hiddenAt])

  return hiddenDuration
}

/**
 * Hook for visibility-aware interval
 *
 * Only runs interval callback when page is visible
 */
export function useVisibleInterval(
  callback: () => void,
  delay: number | null,
  options?: { runOnVisible?: boolean }
): void {
  const isVisible = usePageVisibility()
  const { runOnVisible = true } = options || {}

  useEffect(() => {
    if (!isVisible || delay === null) return

    // Run immediately when becoming visible (optional)
    if (runOnVisible) {
      callback()
    }

    const intervalId = setInterval(callback, delay)
    return () => clearInterval(intervalId)
  }, [isVisible, delay, callback, runOnVisible])
}

/**
 * Hook for visibility-aware timeout
 *
 * Pauses timeout when page is hidden, resumes when visible
 */
export function useVisibleTimeout(
  callback: () => void,
  delay: number | null
): { clear: () => void; reset: () => void } {
  const isVisible = usePageVisibility()
  const [remainingTime, setRemainingTime] = useState(delay)
  const [startTime, setStartTime] = useState<number | null>(null)

  useEffect(() => {
    if (remainingTime === null || remainingTime <= 0) return

    if (isVisible) {
      setStartTime(Date.now())
      const timeoutId = setTimeout(callback, remainingTime)
      return () => {
        clearTimeout(timeoutId)
        setRemainingTime(prev => {
          if (prev === null) return null
          const elapsed = Date.now() - (startTime || Date.now())
          return Math.max(0, prev - elapsed)
        })
      }
    }
    // When hidden, remaining time is preserved
  }, [isVisible, remainingTime, callback, startTime])

  const clear = useCallback(() => {
    setRemainingTime(null)
  }, [])

  const reset = useCallback(() => {
    setRemainingTime(delay)
    setStartTime(null)
  }, [delay])

  return { clear, reset }
}
