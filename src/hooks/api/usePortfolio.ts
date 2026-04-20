"use client"

/**
 * React Query hooks for user portfolio data
 * Balances, orders, positions, and trading stats
 */

import { useQuery, type UseQueryOptions } from '@tanstack/react-query'
import { balancesAPI, ordersAPI, positionsAPI } from '@/lib/api/endpoints'
import { queryKeys } from '@/providers/query-provider'
import type {
  TokenBalance,
  PortfolioSummary,
  Order,
  Fill,
  Position,
  PositionSummary,
  TradingStats,
  PaginatedResponse,
  PaginationParams,
  TimeFrame,
} from '@/lib/api/types'

// ============================================================================
// Balances
// ============================================================================

/**
 * Get all token balances for an address
 * Revalidates every 10 seconds
 */
export function useBalances(
  address: string | undefined,
  options?: Omit<UseQueryOptions<TokenBalance[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.balances.all(address || ''),
    queryFn: () => balancesAPI.getAll(address!),
    staleTime: 10 * 1000, // 10 seconds
    enabled: !!address,
    ...options,
  })
}

/**
 * Get portfolio summary with total value and PnL
 * Used in dashboard overview
 */
export function usePortfolioSummary(
  address: string | undefined,
  options?: Omit<UseQueryOptions<PortfolioSummary>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.balances.summary(address || ''),
    queryFn: () => balancesAPI.getSummary(address!),
    staleTime: 10 * 1000,
    enabled: !!address,
    ...options,
  })
}

/**
 * Get specific token balance
 * Useful for swap forms
 */
export function useTokenBalance(
  address: string | undefined,
  tokenSymbol: string,
  options?: Omit<UseQueryOptions<TokenBalance>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.balances.token(address || '', tokenSymbol),
    queryFn: () => balancesAPI.getToken(address!, tokenSymbol),
    staleTime: 10 * 1000,
    enabled: !!address && !!tokenSymbol,
    ...options,
  })
}

/**
 * Get formatted balances ready for frontend display
 * Includes price and USD value
 */
export function useFormattedBalances(
  address: string | undefined,
  options?: Omit<UseQueryOptions<TokenBalance[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: [...queryKeys.balances.all(address || ''), 'formatted'] as const,
    queryFn: () => balancesAPI.getFormatted(address!),
    staleTime: 10 * 1000,
    enabled: !!address,
    ...options,
  })
}

/**
 * Get native MON balance only
 * Fast query for header/wallet display
 */
export function useNativeBalance(
  address: string | undefined,
  options?: Omit<
    UseQueryOptions<{ balance: string; balanceFormatted: number }>,
    'queryKey' | 'queryFn'
  >
) {
  return useQuery({
    queryKey: [...queryKeys.balances.all(address || ''), 'native'] as const,
    queryFn: () => balancesAPI.getNative(address!),
    staleTime: 5 * 1000, // 5 seconds - frequently updated
    enabled: !!address,
    ...options,
  })
}

// ============================================================================
// Orders
// ============================================================================

/**
 * Get open orders for an address
 * Active orders that haven't been filled or cancelled
 */
export function useOpenOrders(
  address: string | undefined,
  params?: PaginationParams,
  options?: Omit<UseQueryOptions<PaginatedResponse<Order>>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.orders.open(address || '', params),
    queryFn: () => ordersAPI.getOpen(address!, params),
    staleTime: 5 * 1000, // 5 seconds - orders change frequently
    enabled: !!address,
    ...options,
  })
}

/**
 * Get order history
 * All past orders (filled, cancelled, partial)
 */
export function useOrderHistory(
  address: string | undefined,
  params?: PaginationParams,
  options?: Omit<UseQueryOptions<PaginatedResponse<Order>>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.orders.history(address || '', params),
    queryFn: () => ordersAPI.getHistory(address!, params),
    staleTime: 30 * 1000, // 30 seconds - historical data
    enabled: !!address,
    ...options,
  })
}

/**
 * Get trade fills (execution history)
 * Shows actual trade executions with prices
 */
export function useTradeFills(
  address: string | undefined,
  params?: PaginationParams,
  options?: Omit<UseQueryOptions<PaginatedResponse<Fill>>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.orders.fills(address || '', params),
    queryFn: () => ordersAPI.getFills(address!, params),
    staleTime: 10 * 1000,
    enabled: !!address,
    ...options,
  })
}

/**
 * Get trading statistics
 * Win rate, total volume, fees, etc.
 */
export function useTradingStats(
  address: string | undefined,
  params?: { timeframe?: TimeFrame },
  options?: Omit<UseQueryOptions<TradingStats>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.orders.stats(address || '', params),
    queryFn: () => ordersAPI.getStats(address!, params),
    staleTime: 60 * 1000, // 1 minute
    enabled: !!address,
    ...options,
  })
}

// ============================================================================
// Positions
// ============================================================================

/**
 * Get open trading positions
 * Current positions with unrealized PnL
 */
export function useOpenPositions(
  address: string | undefined,
  options?: Omit<UseQueryOptions<Position[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.positions.open(address || ''),
    queryFn: () => positionsAPI.getOpen(address!),
    staleTime: 10 * 1000,
    enabled: !!address,
    ...options,
  })
}

/**
 * Get closed positions
 * Historical positions with realized PnL
 */
export function usePositionHistory(
  address: string | undefined,
  params?: PaginationParams,
  options?: Omit<UseQueryOptions<PaginatedResponse<Position>>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.positions.history(address || '', params),
    queryFn: () => positionsAPI.getHistory(address!, params),
    staleTime: 30 * 1000,
    enabled: !!address,
    ...options,
  })
}

/**
 * Get position summary
 * Aggregated position metrics and performance
 */
export function usePositionSummary(
  address: string | undefined,
  options?: Omit<UseQueryOptions<PositionSummary>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.positions.summary(address || ''),
    queryFn: () => positionsAPI.getSummary(address!),
    staleTime: 10 * 1000,
    enabled: !!address,
    ...options,
  })
}

// ============================================================================
// Combined Hooks
// ============================================================================

/**
 * Get complete portfolio overview
 * Combines balances, positions, and stats
 */
export function usePortfolioOverview(address: string | undefined) {
  const balances = useBalances(address)
  const summary = usePortfolioSummary(address)
  const positions = useOpenPositions(address)
  const stats = useTradingStats(address, { timeframe: '24h' })

  return {
    balances,
    summary,
    positions,
    stats,
    isLoading: balances.isLoading || summary.isLoading || positions.isLoading || stats.isLoading,
    isError: balances.isError || summary.isError || positions.isError || stats.isError,
  }
}
