/**
 * useTokenBalances - React Query hook for Token Balance Fetching
 *
 * Industrial Standard Pattern (like Uniswap, Pancakeswap, 1inch)
 *
 * Features:
 * - Address-based token identification (NOT symbol - symbols can duplicate!)
 * - On-demand fetching (no auto-polling by default - reduces server load)
 * - Refresh after transactions using refetch() or query invalidation
 * - Optimized caching and revalidation
 * - Proper error handling with retry logic
 * - TypeScript type safety
 *
 * Usage:
 * ```tsx
 * const { data, isLoading, error, refetch } = useTokenBalances({
 *   address: '0x123...',
 *   tokenAddresses: ['0xabc...', '0xdef...'], // optional filter
 * })
 *
 * // Refresh after transaction
 * await executeTransaction()
 * refetch()
 * ```
 */

import { useQuery } from '@tanstack/react-query'
import type { Address } from 'viem'
import type { NetworkKey } from '@/config/network'

export interface TokenBalance {
  tokenAddress: Address
  symbol: string
  name: string
  decimals: number
  balance: string // raw balance (bigint as string)
  formatted: string // human-readable with decimals
  usdValue: number
  isNative: boolean
}

export interface BalanceResponse {
  address: Address
  balances: TokenBalance[]
  totalUsdValue: number
  timestamp: string
}

interface UseTokenBalancesOptions {
  /**
   * Wallet address to fetch balances for
   */
  address?: Address

  /**
   * Optional: Filter specific token addresses
   * If not provided, fetches all tokens from TOKEN_LIST
   *
   * Example: ['0xabc...', '0xdef...']
   */
  tokenAddresses?: Address[]

  /**
   * Network to fetch balances from
   * Default: uses DEFAULT_NETWORK from config
   */
  network?: NetworkKey

  /**
   * Auto-refresh interval in milliseconds
   * Default: false (no auto-polling - on-demand only)
   * Set to a number to enable polling (not recommended - use transaction callbacks)
   */
  refetchInterval?: number | false

  /**
   * Enable/disable the query
   * Default: true
   */
  enabled?: boolean
}

/**
 * Fetch token balances from API
 */
async function fetchTokenBalances(
  address: Address,
  tokenAddresses?: Address[],
  network?: NetworkKey
): Promise<BalanceResponse> {
  const params = new URLSearchParams({ address })

  if (tokenAddresses && tokenAddresses.length > 0) {
    params.append('tokenAddresses', tokenAddresses.join(','))
  }

  if (network) {
    params.append('network', network)
  }

  const response = await fetch(`/api/balances?${params.toString()}`)

  if (!response.ok) {
    throw new Error(`Failed to fetch balances: ${response.statusText}`)
  }

  return response.json()
}

/**
 * React Query hook for fetching token balances
 *
 * Pattern: Same as useSpotData, useMarketData (industrial standard)
 *
 * NOTE: Auto-polling is disabled by default to reduce server load.
 * Balances should be refreshed:
 * - After user transactions (using refetch())
 * - On manual refresh button click
 * - On page load/window focus
 */
export function useTokenBalances({
  address,
  tokenAddresses,
  network,
  refetchInterval = false, // No auto-polling by default
  enabled = true
}: UseTokenBalancesOptions) {
  return useQuery({
    queryKey: ['balances', address, network, tokenAddresses?.join(',')],
    queryFn: () => {
      if (!address) {
        throw new Error('Address is required')
      }
      return fetchTokenBalances(address, tokenAddresses, network)
    },
    staleTime: 30 * 1000, // Consider data stale after 30 seconds
    refetchInterval: enabled && address && refetchInterval ? refetchInterval : false,
    refetchIntervalInBackground: false, // Don't poll in background
    refetchOnWindowFocus: true, // Refetch when user returns to tab
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
    enabled: enabled && !!address, // Only fetch if enabled AND address exists
  })
}

/**
 * Helper: Get balance for specific token address
 */
export function getTokenBalance(
  balances: TokenBalance[] | undefined,
  tokenAddress: Address
): TokenBalance | undefined {
  return balances?.find(
    b => b.tokenAddress.toLowerCase() === tokenAddress.toLowerCase()
  )
}

/**
 * Helper: Get total USD value
 */
export function getTotalUsdValue(balances: TokenBalance[] | undefined): number {
  return balances?.reduce((total, b) => total + b.usdValue, 0) || 0
}

/**
 * Helper: Filter non-zero balances
 */
export function getNonZeroBalances(balances: TokenBalance[] | undefined): TokenBalance[] {
  return balances?.filter(b => parseFloat(b.formatted) > 0) || []
}
