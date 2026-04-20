import { useState, useEffect, useCallback, useRef } from 'react'
import { Address } from 'viem'
import { TokenInfo, getWMONAddress } from '@/config/tokens'
import { getContractsForNetwork } from '@/config/contracts'
import networkStore from '@/stores/networkStore'
import type { NetworkKey } from '@/config/network'

const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000'

/**
 * Get the effective token address for contract calls
 * Native tokens (0x0) are converted to their wrapped version (WMON)
 */
function getEffectiveAddress(token: TokenInfo, network: NetworkKey): Address {
  if (token.isNative || token.address.toLowerCase() === NATIVE_ADDRESS.toLowerCase()) {
    return getWMONAddress(network) as Address
  }
  return token.address as Address
}

/**
 * On-Chain Quote Response from DexAggregator
 */
export interface OnChainQuote {
  expectedAmountOut: bigint
  minAmountOut: bigint
  bestRouter: Address
  priceImpactBPS: number
  estimatedGas: bigint
  price: number
  inversePrice: number
  slippageBPS: number
  source: 'on-chain' // Always on-chain for this hook
}

export interface UseOnChainQuoteOptions {
  tokenIn: TokenInfo
  tokenOut: TokenInfo
  amountIn: bigint
  slippageBPS?: number // Default: 50 (0.5%)
  enabled?: boolean
  refetchInterval?: number // Auto-refetch interval in ms
}

export interface UseOnChainQuoteReturn {
  quote: OnChainQuote | null
  isLoading: boolean
  isError: boolean
  error: Error | null
  refetch: () => Promise<void>
}

/**
 * Hook to get swap quotes directly from on-chain DexAggregator contract
 *
 * Features:
 * - Direct blockchain reads via RPC
 * - No backend API dependency
 * - Real-time liquidity data
 * - Automatic route finding across all DEXs
 *
 * @param options Quote parameters
 * @returns Quote data and status
 */
export const useOnChainQuote = (options: UseOnChainQuoteOptions): UseOnChainQuoteReturn => {
  const {
    tokenIn,
    tokenOut,
    amountIn,
    slippageBPS = 50, // 0.5% default
    enabled = true,
    refetchInterval,
  } = options

  const [quote, setQuote] = useState<OnChainQuote | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isError, setIsError] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const isMounted = useRef(true)
  const abortControllerRef = useRef<AbortController | null>(null)

  /**
   * Fetch quote from DexAggregator smart contract
   */
  const fetchQuote = useCallback(async () => {
    // Don't fetch if disabled or amount is 0
    if (!enabled || amountIn === 0n) {
      setQuote(null)
      return
    }

    // Cancel any pending request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    abortControllerRef.current = new AbortController()

    setIsLoading(true)
    setIsError(false)
    setError(null)

    try {
      // Dynamic imports to reduce bundle size
      const { createPublicClient } = await import('viem')
      const { networks } = await import('@/config/network')
      const { createProxyTransport } = await import('@/lib/rpc-transport')

      // Get current network from store
      const currentNetwork = networkStore.currentNetwork
      const contracts = getContractsForNetwork(currentNetwork)

      // Create viem client for current network
      const publicClient = createPublicClient({
        chain: networks[currentNetwork].viemChain,
        transport: createProxyTransport(currentNetwork),
      })

      // Convert native tokens to wrapped versions for contract calls
      const effectiveTokenIn = getEffectiveAddress(tokenIn, currentNetwork)
      const effectiveTokenOut = getEffectiveAddress(tokenOut, currentNetwork)

      console.log('[OnChainQuote] Fetching quote from contract:', {
        network: currentNetwork,
        contract: contracts.dexAggregator.address,
        tokenIn: effectiveTokenIn,
        tokenOut: effectiveTokenOut,
        originalTokenIn: tokenIn.address,
        originalTokenOut: tokenOut.address,
        amountIn: amountIn.toString(),
      })

      // Call getQuoteWithSlippage - returns (expectedOut, minOut)
      const [expectedOut, minOut] = await publicClient.readContract({
        address: contracts.dexAggregator.address,
        abi: contracts.dexAggregator.abi,
        functionName: 'getQuoteWithSlippage',
        args: [effectiveTokenIn, effectiveTokenOut, amountIn],
      }) as [bigint, bigint]

      // Also call findBestRoute to get the router address
      const [bestRouter] = await publicClient.readContract({
        address: contracts.dexAggregator.address,
        abi: contracts.dexAggregator.abi,
        functionName: 'findBestRoute',
        args: [effectiveTokenIn, effectiveTokenOut, amountIn],
      }) as [Address, bigint]

      // Only update state if component is still mounted
      if (!isMounted.current) return

      // Calculate price and price impact
      const amountInFloat = parseFloat(amountIn.toString()) / Math.pow(10, tokenIn.decimals)
      const expectedOutFloat = parseFloat(expectedOut.toString()) / Math.pow(10, tokenOut.decimals)
      const price = expectedOutFloat / amountInFloat
      const inversePrice = amountInFloat / expectedOutFloat

      // Calculate price impact from minOut vs expectedOut
      const slippageAmount = expectedOut - minOut
      const priceImpactBPS = expectedOut > 0n
        ? Number((slippageAmount * 10000n) / expectedOut)
        : 0

      // Estimate gas (conservative estimate for swap)
      const estimatedGas = 200000n // ~200k gas for DEX swap

      const parsedQuote: OnChainQuote = {
        expectedAmountOut: expectedOut,
        minAmountOut: minOut,
        bestRouter,
        priceImpactBPS,
        estimatedGas,
        price,
        inversePrice,
        slippageBPS,
        source: 'on-chain',
      }

      setQuote(parsedQuote)
      console.log('[OnChainQuote] Quote fetched successfully:', {
        expectedOut: expectedOut.toString(),
        minOut: minOut.toString(),
        bestRouter,
        priceImpactBPS,
      })
    } catch (err: any) {
      // Ignore abort errors
      if (err.name === 'AbortError') {
        return
      }

      console.error('[OnChainQuote] Failed to fetch quote:', err)

      if (isMounted.current) {
        setIsError(true)
        setError(err instanceof Error ? err : new Error(String(err)))
        setQuote(null)
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false)
      }
    }
  }, [tokenIn, tokenOut, amountIn, slippageBPS, enabled])

  // Auto-fetch when dependencies change
  useEffect(() => {
    fetchQuote()
  }, [fetchQuote])

  // Auto-refetch at interval if specified
  useEffect(() => {
    if (!refetchInterval || !enabled) return

    const interval = setInterval(() => {
      fetchQuote()
    }, refetchInterval)

    return () => clearInterval(interval)
  }, [fetchQuote, refetchInterval, enabled])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [])

  return {
    quote,
    isLoading,
    isError,
    error,
    refetch: fetchQuote,
  }
}
