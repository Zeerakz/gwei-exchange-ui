import { createPublicClient, http, type Address } from 'viem'
import { getContractsForNetwork, getDexAggregatorAddress } from '@/config/contracts'
import { getWMONAddress } from '@/config/tokens'
import type { TokenInfo } from '@/config/tokens'
import type { NetworkKey } from '@/config/network'

// Server-side on-chain quote client
// Use direct HTTP transport instead of proxy (for server-side calls)

const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000'

/**
 * Get the effective token address for contract calls
 * Native tokens (0x0) are converted to their wrapped version (WMON)
 */
function getEffectiveAddress(token: TokenInfo, network: NetworkKey): Address {
  const wmonAddress = getWMONAddress(network)
  if (token.isNative || token.address.toLowerCase() === NATIVE_ADDRESS.toLowerCase()) {
    return wmonAddress as Address
  }
  return token.address as Address
}

/**
 * Get quote directly from DexAggregator contract (server-side)
 * @param tokenIn Input token
 * @param tokenOut Output token
 * @param amountIn Amount in wei
 * @param rpcUrl Direct RPC URL (not proxy)
 * @param chain Viem chain config
 * @param network Network key for contract address selection
 * @returns Quote data or null if failed
 */
export async function getOnChainQuote(
  tokenIn: TokenInfo,
  tokenOut: TokenInfo,
  amountIn: bigint,
  rpcUrl: string,
  chain: any,
  network: NetworkKey = 'monad-testnet'
): Promise<{
  expectedAmountOut: bigint
  minAmountOut: bigint
  bestRouter: Address
  slippageBPS: number
} | null> {
  try {
    // Create public client with direct RPC
    const publicClient = createPublicClient({
      chain,
      transport: http(rpcUrl, {
        timeout: 10000, // 10s timeout
      }),
    })

    // Get network-specific contract
    const contracts = getContractsForNetwork(network)
    const aggregatorAddress = getDexAggregatorAddress(network)

    // Convert native tokens to wrapped versions for contract calls
    const effectiveTokenIn = getEffectiveAddress(tokenIn, network)
    const effectiveTokenOut = getEffectiveAddress(tokenOut, network)

    console.log('[AggregatorClient] Fetching on-chain quote:', {
      contract: aggregatorAddress,
      network,
      tokenIn: effectiveTokenIn,
      tokenOut: effectiveTokenOut,
      originalTokenIn: tokenIn.address,
      originalTokenOut: tokenOut.address,
      amountIn: amountIn.toString(),
    })

    // Call getQuoteWithSlippage
    const [expectedOut, minOut] = await publicClient.readContract({
      address: aggregatorAddress,
      abi: contracts.dexAggregator.abi,
      functionName: 'getQuoteWithSlippage',
      args: [effectiveTokenIn, effectiveTokenOut, amountIn],
    }) as [bigint, bigint]

    // Get bestRouter
    const [bestRouter] = await publicClient.readContract({
      address: aggregatorAddress,
      abi: contracts.dexAggregator.abi,
      functionName: 'findBestRoute',
      args: [effectiveTokenIn, effectiveTokenOut, amountIn],
    }) as [Address, bigint]

    // Calculate slippage from expectedOut vs minOut
    const slippageAmount = expectedOut - minOut
    const slippageBPS = expectedOut > 0n
      ? Number((slippageAmount * 10000n) / expectedOut)
      : 50 // Default 0.5%

    console.log('[AggregatorClient] On-chain quote SUCCESS:', {
      expectedOut: expectedOut.toString(),
      minOut: minOut.toString(),
      bestRouter,
      slippageBPS,
    })

    return {
      expectedAmountOut: expectedOut,
      minAmountOut: minOut,
      bestRouter,
      slippageBPS,
    }
  } catch (error) {
    console.error('[AggregatorClient] On-chain quote FAILED:', error)
    return null
  }
}
