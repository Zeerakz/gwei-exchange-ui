"use client"

/**
 * React Query hooks for market data (tokens, pairs, pools)
 * Server state management with automatic caching and revalidation
 *
 * Note: useTokensMarket automatically syncs tokens to the hybrid registry
 */

import { useEffect, useState } from 'react'
import { useQuery, keepPreviousData, useQueryClient, type UseQueryOptions } from '@tanstack/react-query'
import { tokensAPI, pairsAPI, poolsAPI } from '@/lib/api/endpoints'
import type { TokenMetadata } from '@/lib/api/types'
import { queryKeys } from '@/providers/query-provider'
import { syncTokensFromAPI, type TokenMarketDataRaw } from '@/lib/token-registry'
import type {
  TokenMarketData,
  TokensMarketResponse,
  TokenSearchResponse,
  TrendingToken,
  TradingPair,
  PoolInfo,
  PaginatedResponse,
  PaginationParams,
  SortParams,
  TimeFrame,
} from '@/lib/api/types'

// ============================================================================
// Tokens
// ============================================================================

/**
 * Get all token symbols
 * Cached for 5 minutes (rarely changes)
 */
export function useTokenSymbols(
  options?: Omit<UseQueryOptions<string[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.tokens.symbols(),
    queryFn: () => tokensAPI.getSymbols(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    ...options,
  })
}

/**
 * Get market data for all tokens
 *
 * Automatically syncs fetched tokens to the hybrid registry
 * so getTokenByAddress/getTokenBySymbol can find new tokens
 *
 * NOTE: Default staleTime is 60s. Token metadata doesn't change often.
 * For real-time price updates, use usePriceFeed hooks instead.
 */
export function useTokensMarket(
  params?: PaginationParams,
  options?: Omit<UseQueryOptions<TokensMarketResponse>, 'queryKey' | 'queryFn'> & {
    network?: string
  }
) {
  const { network = 'monad-mainnet', ...queryOptions } = options || {}

  const query = useQuery({
    queryKey: queryKeys.tokens.market(params),
    queryFn: () => tokensAPI.getMarket(params),
    staleTime: 60 * 1000, // 60 seconds - token metadata doesn't change often
    refetchOnWindowFocus: false, // Don't refetch on tab focus
    ...queryOptions,
  })

  // Sync fetched tokens to the hybrid registry
  useEffect(() => {
    if (query.data?.data?.tokens) {
      syncTokensFromAPI(query.data.data.tokens, network)
    }
  }, [query.data, network])

  return query
}

/**
 * Search tokens by symbol, name, or address across ALL tokens in the DB.
 * Uses server-side search (not client-side filter) — can find any of 6000+ tokens.
 *
 * - Debounced 300ms: API call fires only after user stops typing
 * - Isolated query key: WebSocket market updates do NOT affect search results
 * - staleTime 30s: same query reuses cached result without refetch
 * - placeholderData: shows previous results while loading new ones (no flicker)
 */
export function useTokenSearch(query: string) {
  const [debouncedQuery, setDebouncedQuery] = useState(query)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300)
    return () => clearTimeout(timer)
  }, [query])

  return useQuery<TokenSearchResponse>({
    queryKey: ['tokens', 'search', debouncedQuery],
    queryFn: () => tokensAPI.search(debouncedQuery),
    enabled: debouncedQuery.trim().length >= 2,
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
  })
}

/**
 * Get social and project metadata for a token by address.
 * Returns description, website, twitter, telegram, discord, logo.
 * Cached for 5 minutes — metadata changes infrequently.
 */
export function useTokenMetadata(
  address: string | null | undefined,
  options?: Omit<UseQueryOptions<TokenMetadata>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.tokens.metadata(address || ''),
    queryFn: () => tokensAPI.getMetadata(address!),
    enabled: !!address && /^0x[a-fA-F0-9]{40}$/.test(address),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
    ...options,
  })
}

/**
 * Get market data for a specific token
 * Used in token detail pages
 */
export function useTokenMarket(
  symbol: string,
  options?: Omit<UseQueryOptions<TokenMarketData>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.tokens.tokenMarket(symbol),
    queryFn: () => tokensAPI.getTokenMarket(symbol),
    staleTime: 5 * 1000, // 5 seconds
    enabled: !!symbol,
    ...options,
  })
}

/**
 * Get trending tokens (highest volume increase)
 * Updated every 30s
 */
export function useTrendingTokens(
  params?: { limit?: number; timeframe?: TimeFrame },
  options?: Omit<UseQueryOptions<TrendingToken[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.tokens.trending(params),
    queryFn: () => tokensAPI.getTrending(params),
    staleTime: 30 * 1000, // 30 seconds
    ...options,
  })
}

/**
 * Get top price gainers
 */
export function useTopGainers(
  params?: { limit?: number; timeframe?: TimeFrame },
  options?: Omit<UseQueryOptions<TokenMarketData[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.tokens.gainers(params),
    queryFn: () => tokensAPI.getGainers(params),
    staleTime: 30 * 1000,
    ...options,
  })
}

/**
 * Get top price losers
 */
export function useTopLosers(
  params?: { limit?: number; timeframe?: TimeFrame },
  options?: Omit<UseQueryOptions<TokenMarketData[]>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.tokens.losers(params),
    queryFn: () => tokensAPI.getLosers(params),
    staleTime: 30 * 1000,
    ...options,
  })
}

// ============================================================================
// Trading Pairs
// ============================================================================

/**
 * Get all trading pairs with pagination and sorting
 */
export function useTradingPairs(
  params?: PaginationParams & SortParams,
  options?: Omit<UseQueryOptions<PaginatedResponse<TradingPair>>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.pairs.list(params),
    queryFn: () => pairsAPI.getAll(params),
    staleTime: 30 * 1000,
    ...options,
  })
}

/**
 * Get pairs for a specific DEX
 */
export function usePairsByDex(
  dexName: string,
  params?: PaginationParams & SortParams,
  options?: Omit<UseQueryOptions<PaginatedResponse<TradingPair>>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.pairs.byDex(dexName, params),
    queryFn: () => pairsAPI.getByDex(dexName, params),
    staleTime: 30 * 1000,
    enabled: !!dexName,
    ...options,
  })
}

// ============================================================================
// Pools
// ============================================================================

/**
 * Get detailed pool information
 */
export function usePool(
  pairAddress: string,
  options?: Omit<UseQueryOptions<PoolInfo>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.pools.detail(pairAddress),
    queryFn: () => poolsAPI.getPool(pairAddress),
    staleTime: 10 * 1000,
    enabled: !!pairAddress,
    ...options,
  })
}

/**
 * Get all pools with aggregated metrics
 */
export function usePools(
  params?: PaginationParams & SortParams,
  options?: Omit<UseQueryOptions<PaginatedResponse<PoolInfo>>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: queryKeys.pools.list(params),
    queryFn: () => poolsAPI.getAll(params),
    staleTime: 30 * 1000,
    ...options,
  })
}

// ============================================================================
// Utility Hooks
// ============================================================================

/**
 * Invalidate market data queries
 * Useful after WebSocket updates
 */
export function useInvalidateMarketData() {
  const queryClient = useQueryClient()

  return {
    invalidateTokens: () => queryClient.invalidateQueries({ queryKey: queryKeys.tokens.all }),
    invalidatePairs: () => queryClient.invalidateQueries({ queryKey: queryKeys.pairs.all }),
    invalidatePools: () => queryClient.invalidateQueries({ queryKey: queryKeys.pools.all }),
    invalidateAll: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tokens.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.pairs.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.pools.all })
    },
  }
}
