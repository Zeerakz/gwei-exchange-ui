'use client'

/**
 * Lending Data WebSocket Hook
 *
 * Provides real-time lending market updates via WebSocket.
 * Integrates with multi-tab leader election.
 *
 * Features:
 * - Real-time APY and utilization updates
 * - Multi-tab support (single connection)
 * - Auto-pause when tab is inactive
 * - MobX store integration
 */

import { useEffect, useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { wsManager, type LendingChannelData, type LendingMarketData } from '@/lib/api/websocket'
import { useIsLeader } from '@/lib/multi-tab'
import { dataChannel } from '@/lib/multi-tab/data-channel'
import { useWebSocketConnection } from '@/providers/websocket-provider'

export interface UseLendingWebSocketOptions {
  /** Enable/disable WebSocket subscription */
  enabled?: boolean
  /** Callback when data is received */
  onUpdate?: (markets: LendingMarketData[]) => void
  /** Pause updates when tab is inactive */
  pauseWhenHidden?: boolean
}

export interface UseLendingWebSocketResult {
  /** Whether WebSocket is connected */
  isConnected: boolean
  /** Whether this tab is the leader */
  isLeader: boolean
  /** Whether updates are paused */
  isPaused: boolean
  /** Manually refresh data */
  refresh: () => void
}

// Query key for lending data
const LENDING_QUERY_KEY = ['lending', 'markets']

/**
 * Hook for real-time lending data via WebSocket
 *
 * @example
 * ```tsx
 * const { isConnected } = useLendingWebSocket({
 *   onUpdate: (markets) => {
 *     // Update MobX store or React Query cache
 *     lendingStore.updateMarkets(markets)
 *   }
 * })
 * ```
 */
export function useLendingWebSocket(
  options: UseLendingWebSocketOptions = {}
): UseLendingWebSocketResult {
  const {
    enabled = true,
    onUpdate,
    pauseWhenHidden = true
  } = options

  const queryClient = useQueryClient()
  const isLeader = useIsLeader()
  const { isConnected } = useWebSocketConnection()
  const unsubscribeRef = useRef<(() => void) | null>(null)

  // Stable refs for callbacks to prevent effect re-runs
  const onUpdateRef = useRef(onUpdate)
  const queryClientRef = useRef(queryClient)

  // Update refs when values change (without triggering effects)
  useEffect(() => {
    onUpdateRef.current = onUpdate
  }, [onUpdate])

  useEffect(() => {
    queryClientRef.current = queryClient
  }, [queryClient])

  /**
   * Handle received lending data - using refs for stable reference
   */
  const handleLendingData = useCallback((data: LendingChannelData['data']) => {
    const markets = data.markets

    // Update React Query cache
    queryClientRef.current.setQueryData(LENDING_QUERY_KEY, (oldData: unknown) => {
      return {
        success: true,
        data: markets,
        timestamp: data.timestamp
      }
    })

    // Call user callback via ref
    onUpdateRef.current?.(markets)
  }, []) // Empty deps - uses refs for stability

  /**
   * Leader tab: Subscribe to channel (connection is managed by WebSocketProvider)
   */
  useEffect(() => {
    if (!enabled || !isLeader || !isConnected) {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
      return
    }

    // Prevent duplicate subscriptions
    if (unsubscribeRef.current) {
      return
    }

    // Subscribe to channel (connection already established by WebSocketProvider)
    unsubscribeRef.current = wsManager.subscribeLending((data) => {
      // Handle data locally
      handleLendingData(data)

      // Broadcast to other tabs
      dataChannel.broadcast('lending', data)
    })

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [enabled, isLeader, isConnected, handleLendingData])

  /**
   * Follower tabs: Listen to BroadcastChannel
   */
  useEffect(() => {
    if (!enabled || isLeader) return

    const unsubscribe = dataChannel.subscribe<LendingChannelData['data']>(
      'lending',
      handleLendingData
    )

    return unsubscribe
  }, [enabled, isLeader, handleLendingData])

  /**
   * Manual refresh function
   */
  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: LENDING_QUERY_KEY })
  }, [queryClient])

  return {
    isConnected,
    isLeader,
    isPaused: false, // No longer pausing - connection is persistent
    refresh
  }
}

/**
 * React Query hook for lending data with WebSocket updates
 */
export function useLendingMarkets(options: UseLendingWebSocketOptions = {}) {
  const { enabled = true, onUpdate } = options

  // Setup WebSocket subscription
  const ws = useLendingWebSocket({
    enabled,
    onUpdate
  })

  return ws
}
