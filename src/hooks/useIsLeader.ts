'use client'

/**
 * React Hook for Leader Election
 *
 * Returns whether this tab is the leader tab.
 * Leader tab is responsible for WebSocket connection.
 */

import { useState, useEffect } from 'react'
import { leaderElection } from '@/lib/multi-tab/leader-election'

/**
 * Hook to check if current tab is the leader
 *
 * Uses consistent initial value (true) for both server and client
 * to prevent hydration mismatch. The actual leader status is determined
 * in useEffect after hydration.
 *
 * @returns true if this tab is the leader, false otherwise
 *
 * @example
 * ```tsx
 * const isLeader = useIsLeader()
 * if (isLeader) {
 *   // Connect to WebSocket
 * }
 * ```
 */
export function useIsLeader(): boolean {
  // Always start with true to match SSR
  // This prevents hydration mismatch
  const [isLeader, setIsLeader] = useState(true)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
    // Subscribe to leader changes after mount
    const unsubscribe = leaderElection.onLeaderChange(setIsLeader)
    return unsubscribe
  }, [])

  // During SSR and initial hydration, return true
  // After mount, return actual leader status
  return isMounted ? isLeader : true
}
