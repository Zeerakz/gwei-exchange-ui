'use client'

/**
 * Spot Data WebSocket Hook
 *
 * Provides real-time spot trading data for a specific symbol.
 * Integrates with multi-tab leader election.
 *
 * Features:
 * - Real-time price updates for trading pair
 * - 24h stats (high, low, volume)
 * - Multi-tab support (single connection)
 * - Auto-pause when tab is inactive
 */

import { useEffect, useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { wsManager, type SpotChannelData } from '@/lib/api/websocket'
import { useIsLeader } from '@/lib/multi-tab'
import { dataChannel } from '@/lib/multi-tab/data-channel'
import { useWebSocketConnection } from '@/providers/websocket-provider'

export interface SpotData {
  symbol: string
  price: number
  priceChange24h: number
  high24h: number
  low24h: number
  volume24h: number
  timestamp: string
}

export interface UseSpotWebSocketOptions {
  /** Trading symbol (e.g., "WMON", "USDC") */
  symbol: string
  /** Enable/disable WebSocket subscription */
  enabled?: boolean
  /** Callback when data is received */
  onUpdate?: (data: SpotData) => void
  /** Pause updates when tab is inactive */
  pauseWhenHidden?: boolean
}

export interface UseSpotWebSocketResult {
  /** Whether WebSocket is connected */
  isConnected: boolean
  /** Whether this tab is the leader */
  isLeader: boolean
  /** Whether updates are paused */
  isPaused: boolean
  /** Current symbol being tracked */
  symbol: string
  /** Manually refresh data */
  refresh: () => void
}

// Query key factory for spot data
const spotQueryKey = (symbol: string) => ['spot', 'data', symbol.toUpperCase()]

/**
 * Hook for real-time spot data via WebSocket
 *
 * @example
 * ```tsx
 * const { isConnected } = useSpotWebSocket({
 *   symbol: 'WMON',
 *   onUpdate: (data) => {
 *     console.log('Price:', data.price)
 *   }
 * })
 * ```
 */
export function useSpotWebSocket(
  options: UseSpotWebSocketOptions
): UseSpotWebSocketResult {
  const {
    symbol,
    enabled = true,
    onUpdate,
    pauseWhenHidden = true
  } = options

  const normalizedSymbol = symbol.toUpperCase()
  const queryClient = useQueryClient()
  const isLeader = useIsLeader()
  const { isConnected } = useWebSocketConnection()
  const unsubscribeRef = useRef<(() => void) | null>(null)
  const currentSymbolRef = useRef(normalizedSymbol)

  // Stable refs for callbacks to prevent effect re-runs
  const onUpdateRef = useRef(onUpdate)
  const queryClientRef = useRef(queryClient)

  // Update refs when values change (without triggering effects)
  useEffect(() => {
    currentSymbolRef.current = normalizedSymbol
  }, [normalizedSymbol])

  useEffect(() => {
    onUpdateRef.current = onUpdate
  }, [onUpdate])

  useEffect(() => {
    queryClientRef.current = queryClient
  }, [queryClient])

  /**
   * Handle received spot data - using refs for stable reference
   */
  const handleSpotData = useCallback((data: SpotChannelData['data']) => {
    // Only process if it matches our symbol
    if (data.symbol.toUpperCase() !== currentSymbolRef.current) return

    const spotData: SpotData = {
      symbol: data.symbol,
      price: data.price,
      priceChange24h: data.priceChange24h,
      high24h: data.high24h,
      low24h: data.low24h,
      volume24h: data.volume24h,
      timestamp: data.timestamp
    }

    // Update React Query cache
    queryClientRef.current.setQueryData(spotQueryKey(data.symbol), (oldData: unknown) => {
      return {
        success: true,
        data: spotData,
        timestamp: data.timestamp
      }
    })

    // Call user callback via ref
    onUpdateRef.current?.(spotData)
  }, []) // Empty deps - uses refs for stability

  /**
   * Leader tab: Subscribe to channel (connection is managed by WebSocketProvider)
   */
  useEffect(() => {
    if (!enabled || !isLeader || !isConnected || !normalizedSymbol) {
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
    unsubscribeRef.current = wsManager.subscribeSpot(normalizedSymbol, (data) => {
      // Handle data locally
      handleSpotData(data)

      // Broadcast to other tabs
      dataChannel.broadcast('spot', data)
    })

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [enabled, isLeader, isConnected, normalizedSymbol, handleSpotData])

  /**
   * Follower tabs: Listen to BroadcastChannel
   */
  useEffect(() => {
    if (!enabled || isLeader) return

    const unsubscribe = dataChannel.subscribe<SpotChannelData['data']>(
      'spot',
      handleSpotData
    )

    return unsubscribe
  }, [enabled, isLeader, handleSpotData])

  /**
   * Manual refresh function
   */
  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: spotQueryKey(normalizedSymbol) })
  }, [queryClient, normalizedSymbol])

  return {
    isConnected,
    isLeader,
    isPaused: false, // No longer pausing - connection is persistent
    symbol: normalizedSymbol,
    refresh
  }
}

/**
 * Hook for real-time candles data
 */
export function useCandlesWebSocket(options: {
  pairAddress: string
  interval: '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w'
  enabled?: boolean
  onUpdate?: (candle: { timestamp: number; open: number; high: number; low: number; close: number; volume: number }) => void
}) {
  const { pairAddress, interval, enabled = true, onUpdate } = options

  const isLeader = useIsLeader()
  const { isConnected } = useWebSocketConnection()
  const unsubscribeRef = useRef<(() => void) | null>(null)
  const onUpdateRef = useRef(onUpdate)

  useEffect(() => {
    onUpdateRef.current = onUpdate
  }, [onUpdate])

  useEffect(() => {
    if (!enabled || !isLeader || !isConnected || !pairAddress) {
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

    unsubscribeRef.current = wsManager.subscribeCandles(pairAddress, interval, (data) => {
      // Convert RawCandle (string values) to normalized candle (number values)
      const rawCandle = data.candle
      const normalizedCandle = {
        timestamp: rawCandle.timestamp,
        open: parseFloat(rawCandle.open || '0'),
        high: parseFloat(rawCandle.high || '0'),
        low: parseFloat(rawCandle.low || '0'),
        close: parseFloat(rawCandle.close || '0'),
        volume: parseFloat(rawCandle.volumeToken1 || rawCandle.volumeToken0 || '0') / 1e18,
      }
      onUpdateRef.current?.(normalizedCandle)
      dataChannel.broadcast('candles', { ...data, candle: normalizedCandle })
    })

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [enabled, isLeader, isConnected, pairAddress, interval])

  return {
    isConnected,
    isLeader,
    isPaused: false
  }
}
