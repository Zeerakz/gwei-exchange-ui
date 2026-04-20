"use client"

/**
 * Hook for accessing the hybrid token registry
 *
 * Provides reactive access to the merged token list (static + API)
 * Automatically re-renders when tokens are synced from backend
 */

import { useMemo } from 'react'
import { useTokensMarket } from '@/hooks/api/useMarketData'
import {
  getTokenByAddress,
  getTokenBySymbol,
  getAllTokens,
  getTokenCount,
  hasToken,
  isSynced,
  getLastSyncTimestamp,
} from '@/lib/token-registry'
import type { TokenInfo } from '@/config/tokens'
import type { NetworkKey } from '@/config/network'

interface UseTokenRegistryOptions {
  network?: NetworkKey | string
  autoFetch?: boolean // Whether to auto-fetch from API (default: true)
  limit?: number // Number of tokens to fetch from API
}

interface UseTokenRegistryResult {
  // Token lookup functions
  getTokenByAddress: (address: string) => TokenInfo | undefined
  getTokenBySymbol: (symbol: string) => TokenInfo | undefined
  hasToken: (address: string) => boolean

  // Token list
  tokens: TokenInfo[]
  tokenCount: number

  // Sync status
  isSynced: boolean
  lastSyncTimestamp: number

  // Query status (from React Query)
  isLoading: boolean
  isError: boolean
  error: Error | null
  refetch: () => void
}

/**
 * Access the hybrid token registry with automatic API sync
 *
 * Usage:
 * ```tsx
 * const { getTokenByAddress, tokens, isLoading } = useTokenRegistry()
 *
 * // Get token info by address
 * const token = getTokenByAddress('0x...')
 *
 * // Get all tokens
 * const allTokens = tokens
 * ```
 */
export function useTokenRegistry(
  options: UseTokenRegistryOptions = {}
): UseTokenRegistryResult {
  const { network = 'monad-mainnet', autoFetch = true, limit = 100 } = options

  // Fetch tokens from API (this also syncs to registry)
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useTokensMarket(
    { limit },
    {
      network,
      enabled: autoFetch,
      staleTime: 10 * 1000, // 10 seconds
    }
  )

  // Create bound lookup functions for the current network
  const lookupFunctions = useMemo(() => ({
    getTokenByAddress: (address: string) => getTokenByAddress(address, network),
    getTokenBySymbol: (symbol: string) => getTokenBySymbol(symbol, network),
    hasToken: (address: string) => hasToken(address, network),
  }), [network])

  // Get all tokens for the network
  const tokens = useMemo(() => getAllTokens(network), [network, data])
  const tokenCount = useMemo(() => getTokenCount(network), [network, data])

  return {
    ...lookupFunctions,
    tokens,
    tokenCount,
    isSynced: isSynced(),
    lastSyncTimestamp: getLastSyncTimestamp(),
    isLoading,
    isError,
    error: error as Error | null,
    refetch,
  }
}

/**
 * Simple hook to get a single token by address
 */
export function useToken(
  address: string | undefined,
  network: NetworkKey | string = 'monad-mainnet'
): TokenInfo | undefined {
  // This will trigger the API fetch and sync
  useTokensMarket(
    { limit: 100 },
    { network, enabled: !!address }
  )

  return useMemo(
    () => address ? getTokenByAddress(address, network) : undefined,
    [address, network]
  )
}

/**
 * Hook to get multiple tokens by addresses
 */
export function useTokens(
  addresses: string[],
  network: NetworkKey | string = 'monad-mainnet'
): (TokenInfo | undefined)[] {
  // This will trigger the API fetch and sync
  useTokensMarket(
    { limit: 100 },
    { network, enabled: addresses.length > 0 }
  )

  return useMemo(
    () => addresses.map(addr => getTokenByAddress(addr, network)),
    [addresses, network]
  )
}
