/**
 * useSpotData - React Query hook for Spot Trading Data
 *
 * Features:
 * - Real-time price updates with auto-refresh
 * - Order book data with depth chart
 * - Trade history
 * - Optimized caching and revalidation
 */

import { useQuery } from '@tanstack/react-query'
import type { Trade, DepthChartData } from '@/types'

export interface SpotStats {
  priceChange24h: number
  volume24h: number
  high24h: number
  low24h: number
}

export interface SpotData {
  trades: Trade[]
  orderBook: {
    buy: { price: number; volume: number }[]
    sell: { price: number; volume: number }[]
  }
  currentPrice: number
  symbol: string
  address?: string // Token address
  ticker: string
  stats: SpotStats
}

interface UseSpotDataOptions {
  symbol: string
  address?: string // Token address (preferred over symbol)
  refetchInterval?: number | false // milliseconds, default 5000 (5 seconds). Set false to disable polling.
  enabled?: boolean
}

/**
 * Fetch spot trading data for a specific token
 * Uses address if provided (more reliable), falls back to symbol
 */
async function fetchSpotData(symbol: string, address?: string): Promise<SpotData> {
  // Prefer address over symbol to avoid duplicate symbol issues
  const params = new URLSearchParams()
  if (address) {
    params.set('address', address)
  }
  params.set('symbol', symbol) // Always include symbol as fallback

  const response = await fetch(`/api/spot?${params.toString()}`)

  if (!response.ok) {
    throw new Error(`Failed to fetch spot data: ${response.statusText}`)
  }

  return response.json()
}

/**
 * Hook to fetch and manage spot trading data with React Query
 *
 * OPTIMIZED: Uses placeholderData to show stale data during refetch
 * This prevents UI flicker when switching tokens - like Uniswap/Jupiter
 */
export function useSpotData({
  symbol,
  address,
  refetchInterval = 5000,
  enabled = true
}: UseSpotDataOptions) {
  return useQuery({
    // Use address in queryKey if available for more specific caching
    queryKey: ['spot', address || symbol],
    queryFn: () => fetchSpotData(symbol, address),
    staleTime: 2000, // Consider data stale after 2 seconds
    refetchInterval: enabled ? refetchInterval : false, // Auto-refresh every 5 seconds
    refetchIntervalInBackground: false, // PERFORMANCE: Don't refresh when tab is inactive (saves battery/bandwidth)
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
    enabled,
    // OPTIMIZED: Keep showing previous data while fetching new data
    // This is the KEY to instant transitions like Jupiter/Uniswap
    placeholderData: (previousData) => previousData,
  })
}

/**
 * Derived data helpers (like MobX computed values)
 */

/**
 * Get buy orders from trades, sorted by price (highest first)
 */
export function getBuyTrades(trades: Trade[]): Trade[] {
  return trades
    .filter(t => t.direction === 'buy')
    .sort((a, b) => b.price - a.price)
    .slice(0, 10)
}

/**
 * Get sell orders from trades, sorted by price (highest first)
 */
export function getSellTrades(trades: Trade[]): Trade[] {
  return trades
    .filter(t => t.direction === 'sell')
    .sort((a, b) => b.price - a.price)
    .slice(0, 10)
}

/**
 * Calculate max total for order book visualization
 */
export function getMaxTotal(trades: Trade[]): number {
  const buyTrades = getBuyTrades(trades)
  const sellTrades = getSellTrades(trades)
  const allOrders = [...buyTrades, ...sellTrades]
  return Math.max(...allOrders.map(order => order.price * order.volume), 0.1)
}

/**
 * Get cumulative buy data for depth chart
 */
export function getCumulativeBuyData(depthData: DepthChartData): { price: number; volume: number }[] {
  const sortedData = [...depthData.buy].sort((a, b) => b.price - a.price)
  let cumulative = 0

  return sortedData.map(item => {
    cumulative += item.volume
    return {
      price: item.price,
      volume: cumulative
    }
  })
}

/**
 * Get cumulative sell data for depth chart
 */
export function getCumulativeSellData(depthData: DepthChartData): { price: number; volume: number }[] {
  const sortedData = [...depthData.sell].sort((a, b) => a.price - b.price)
  let cumulative = 0

  return sortedData.map(item => {
    cumulative += item.volume
    return {
      price: item.price,
      volume: cumulative
    }
  })
}
