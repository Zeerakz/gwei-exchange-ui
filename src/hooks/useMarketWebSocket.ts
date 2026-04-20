'use client'

/**
 * Market Data WebSocket Hook
 *
 * Provides real-time market data updates via WebSocket.
 * Integrates with multi-tab leader election - only the leader
 * tab maintains the WebSocket connection.
 *
 * Features:
 * - Real-time price updates
 * - Multi-tab support (single connection)
 * - Auto-pause when tab is inactive
 * - Automatic reconnection
 * - React Query cache integration
 */

import { useEffect, useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { wsManager, type MarketChannelData } from '@/lib/api/websocket'
import { useIsLeader } from '@/lib/multi-tab'
import { dataChannel } from '@/lib/multi-tab/data-channel'
import { useWebSocketConnection } from '@/providers/websocket-provider'
import { syncTokensFromAPI } from '@/lib/token-registry'
import { queryKeys } from '@/providers/query-provider'
import type { TokenMarketDataRaw } from '@/lib/api/types'

export interface UseMarketWebSocketOptions {
  /** Enable/disable WebSocket subscription */
  enabled?: boolean
  /** Limit number of tokens */
  limit?: number
  /** Callback when data is received */
  onUpdate?: (tokens: TokenMarketDataRaw[]) => void
  /** Network for token registry sync */
  network?: string
  /** Pause updates when tab is inactive */
  pauseWhenHidden?: boolean
}

export interface UseMarketWebSocketResult {
  /** Whether WebSocket is connected */
  isConnected: boolean
  /** Whether this tab is the leader */
  isLeader: boolean
  /** Whether updates are paused */
  isPaused: boolean
  /** Manually refresh data */
  refresh: () => void
}

/**
 * Hook for real-time market data via WebSocket
 *
 * @example
 * ```tsx
 * const { isConnected, isLeader } = useMarketWebSocket({
 *   onUpdate: (tokens) => console.log('Updated:', tokens.length),
 *   pauseWhenHidden: true,
 * })
 * ```
 */
export function useMarketWebSocket(
  options: UseMarketWebSocketOptions = {}
): UseMarketWebSocketResult {
  const {
    enabled = true,
    limit = 100,
    onUpdate,
    network = 'monad-mainnet',
    pauseWhenHidden = true
  } = options

  const queryClient = useQueryClient()
  const isLeader = useIsLeader()
  const { isConnected } = useWebSocketConnection()
  const unsubscribeRef = useRef<(() => void) | null>(null)

  // Stable refs for callbacks to prevent effect re-runs
  const onUpdateRef = useRef(onUpdate)
  const queryClientRef = useRef(queryClient)
  const networkRef = useRef(network)
  const limitRef = useRef(limit)

  // Update refs when values change (without triggering effects)
  useEffect(() => {
    onUpdateRef.current = onUpdate
  }, [onUpdate])

  useEffect(() => {
    queryClientRef.current = queryClient
  }, [queryClient])

  useEffect(() => {
    networkRef.current = network
  }, [network])

  useEffect(() => {
    limitRef.current = limit
  }, [limit])

  /**
   * Handle received market data - using refs for stable reference
   */
  const handleMarketData = useCallback((data: MarketChannelData['data'] | unknown) => {
    // Defensive: Check if data has expected structure
    // Backend might send data in different formats
    let tokens: TokenMarketDataRaw[] = []

    if (data && typeof data === 'object') {
      // Format 1: { tokens: [...] }
      if ('tokens' in data && Array.isArray((data as any).tokens)) {
        tokens = (data as any).tokens
      }
      // Format 2: Direct array
      else if (Array.isArray(data)) {
        tokens = data as TokenMarketDataRaw[]
      }
      // Format 3: { data: { tokens: [...] } }
      else if ('data' in data && (data as any).data?.tokens) {
        tokens = (data as any).data.tokens
      }
    }

    if (tokens.length === 0) {
      console.warn('[WebSocket] Received market data in unexpected format:', data)
      return
    }

    // Sync to token registry
    syncTokensFromAPI(tokens, networkRef.current)

    // Update React Query cache
    queryClientRef.current.setQueryData(
      queryKeys.tokens.market({ limit: limitRef.current }),
      (oldData: { success: boolean; data: { tokens: TokenMarketDataRaw[] } } | undefined) => {
        if (!oldData) {
          return {
            success: true,
            data: { tokens },
            pagination: { total: tokens.length, limit: limitRef.current, offset: 0 }
          }
        }
        return {
          ...oldData,
          data: { ...oldData.data, tokens }
        }
      }
    )

    // Call user callback via ref
    onUpdateRef.current?.(tokens)
  }, []) // Empty deps - uses refs for stability

  /**
   * Leader tab: Subscribe to channel (connection is managed by WebSocketProvider)
   */
  useEffect(() => {
    if (!enabled || !isLeader || !isConnected) {
      // Cleanup if conditions change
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
    unsubscribeRef.current = wsManager.subscribeMarket(
      (data) => {
        // Handle data locally
        handleMarketData(data)

        // Broadcast to other tabs
        dataChannel.broadcast('market', data)
      },
      { limit: limitRef.current }
    )

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [enabled, isLeader, isConnected, handleMarketData])

  /**
   * Follower tabs: Listen to BroadcastChannel
   */
  useEffect(() => {
    if (!enabled || isLeader) return

    const unsubscribe = dataChannel.subscribe<MarketChannelData['data']>(
      'market',
      handleMarketData
    )

    return unsubscribe
  }, [enabled, isLeader, handleMarketData])

  /**
   * Manual refresh function
   */
  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.tokens.market({ limit }) })
  }, [queryClient, limit])

  return {
    isConnected,
    isLeader,
    isPaused: false, // No longer pausing - connection is persistent
    refresh
  }
}

/**
 * Hook that combines REST initial fetch + WebSocket updates
 *
 * Use this instead of useTokensMarket when you want real-time updates
 */
export function useMarketDataWithWebSocket(options: UseMarketWebSocketOptions = {}) {
  const { enabled = true, limit = 100, network = 'monad-mainnet' } = options

  // WebSocket for real-time updates
  const ws = useMarketWebSocket({
    ...options,
    enabled
  })

  return ws
}
