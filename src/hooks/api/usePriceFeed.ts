"use client"

/**
 * React Query hooks for price feed and OHLCV data
 * Used for charts, real-time prices, and trading views
 */

import { useQuery, type UseQueryOptions } from '@tanstack/react-query'
import { priceFeedAPI, poolsAPI } from '@/lib/api/endpoints'
import { queryKeys } from '@/providers/query-provider'
import type { RealtimePrice, Candle, OHLCVParams } from '@/lib/api/types'

// ============================================================================
// Real-time Prices
// ============================================================================

/**
 * Get real-time price with 24h stats
 * High-frequency updates (5s staleTime)
 */
export function useRealtimePrice(
  pair: string,
  options?: Omit<UseQueryOptions<RealtimePrice>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.priceFeed.realtime(pair),
    queryFn: () => priceFeedAPI.getRealtime(pair),
    staleTime: 5 * 1000, // 5 seconds - real-time data
    refetchInterval: 5 * 1000, // Auto-refetch every 5s
    enabled: !!pair,
    ...options,
  })
}

/**
 * Get latest price from recent swap
 * Ultra-fast price updates
 */
export function useCurrentPrice(
  pairAddress: string,
  options?: Omit<
    UseQueryOptions<{ price: number; timestamp: number }>,
    'queryKey' | 'queryFn'
  >
) {
  return useQuery({
    queryKey: queryKeys.priceFeed.current(pairAddress),
    queryFn: () => priceFeedAPI.getCurrent(pairAddress),
    staleTime: 3 * 1000, // 3 seconds
    refetchInterval: 3 * 1000,
    enabled: !!pairAddress,
    ...options,
  })
}

// ============================================================================
// OHLCV Candlestick Data
// ============================================================================

/**
 * Get OHLCV candlestick data for charts
 * Used in TradingView and other chart components
 */
export function useCandles(
  pair: string,
  params?: OHLCVParams,
  options?: Omit<UseQueryOptions<Candle[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.priceFeed.candles(pair, params),
    queryFn: () => priceFeedAPI.getCandles(pair, params),
    staleTime: 60 * 1000, // 1 minute
    enabled: !!pair,
    ...options,
  })
}

/**
 * Get OHLCV data for a specific pool
 * More specific than pair candles
 */
export function usePoolOHLCV(
  pairAddress: string,
  params?: OHLCVParams,
  options?: Omit<UseQueryOptions<Candle[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.pools.ohlcv(pairAddress, params),
    queryFn: () => poolsAPI.getPoolOHLCV(pairAddress, params),
    staleTime: 60 * 1000,
    enabled: !!pairAddress,
    ...options,
  })
}

/**
 * Get OHLCV with timestamp filtering
 * Useful for historical data analysis
 */
export function useOHLCV(
  pairAddress: string,
  params?: OHLCVParams,
  options?: Omit<UseQueryOptions<Candle[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.priceFeed.ohlcv(pairAddress, params),
    queryFn: () => priceFeedAPI.getOHLCV(pairAddress, params),
    staleTime: 60 * 1000,
    enabled: !!pairAddress,
    ...options,
  })
}

/**
 * Get historical price data across DEXes
 * For price history charts
 */
export function usePriceHistory(
  token0: string,
  token1: string,
  params?: { from?: number; to?: number; limit?: number },
  options?: Omit<UseQueryOptions<Candle[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: [...queryKeys.priceFeed.all, 'history', token0, token1, params] as const,
    queryFn: () => priceFeedAPI.getHistory(token0, token1, params),
    staleTime: 2 * 60 * 1000, // 2 minutes - historical data changes less frequently
    enabled: !!token0 && !!token1,
    ...options,
  })
}

// ============================================================================
// WebSocket-Enhanced Hooks
// ============================================================================

/**
 * Real-time price with WebSocket updates
 * Combines React Query with WebSocket for ultra-fast updates
 */
import { useWebSocket } from '@/lib/api/websocket'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

export function useRealtimePriceWithWS(pair: string, enabled = true) {
  const queryClient = useQueryClient()
  const query = useRealtimePrice(pair, { enabled })

  // Subscribe to WebSocket for real-time swap events
  const { latestSwap, isConnected } = useWebSocket({
    enabled,
    onSwap: (swap) => {
      // Invalidate price queries when new swap occurs for this pair
      if (swap.pairAddress.toLowerCase().includes(pair.toLowerCase())) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.priceFeed.realtime(pair),
        })
      }
    },
  })

  return {
    ...query,
    isConnected,
    latestSwap,
  }
}
