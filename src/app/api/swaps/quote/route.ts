// app/api/swaps/quote/route.ts - Secure proxy with on-chain fallback
import { NextRequest, NextResponse } from "next/server"
import { getCached, setCached } from "@/lib/cache"
import { CACHE_KEYS } from "@/lib/cache-keys"
import { getOnChainQuote } from "@/lib/aggregator-client"
import { getTokenBySymbol, getTokenByAddress, TokenInfo } from "@/config/tokens"
import { networks, DEFAULT_NETWORK, NetworkKey } from "@/config/network"

// Disable static caching for this route
export const dynamic = 'force-dynamic'
export const revalidate = 0

// Backend API configuration (SERVER-ONLY - not exposed to client)
const BACKEND_API_URL = process.env.BACKEND_API_URL || 'https://api.gwei.exchange'
const BACKEND_API_KEY = process.env.BACKEND_API_KEY // Optional: if backend requires API key

// RPC configuration for on-chain quotes
const ALCHEMY_API_KEY = process.env.ALCHEMY_API_KEY

// Helper to get RPC URL for a network
function getRpcUrl(network: string): string {
  if (network === "monad-mainnet") {
    return "https://rpc.monad.xyz"
  }
  if (network === "monad-testnet") {
    return ALCHEMY_API_KEY
      ? `https://monad-testnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`
      : 'https://testnet-rpc.monad.xyz'
  }
  // Sepolia
  return ALCHEMY_API_KEY
    ? `https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}`
    : 'https://rpc.sepolia.org'
}

/**
 * Resolve token info from address or symbol
 * Priority: address lookup > symbol lookup > create minimal TokenInfo for discovered tokens
 * This ensures correct token resolution even for tokens not in static config
 */
function resolveToken(
  addressOrSymbol: string,
  symbolFallback: string | undefined,
  network: NetworkKey,
  decimals?: number
): TokenInfo | undefined {
  // First try to resolve by address (preferred - unique identifier)
  if (addressOrSymbol && addressOrSymbol.startsWith('0x') && addressOrSymbol.length === 42) {
    const tokenByAddress = getTokenByAddress(addressOrSymbol, network)
    if (tokenByAddress) {
      console.log(`[Swaps API] Resolved token by address: ${addressOrSymbol} -> ${tokenByAddress.symbol}`)
      return tokenByAddress
    }

    // For discovered tokens not in static config, create minimal TokenInfo
    // This allows on-chain quotes to work with any token address
    if (symbolFallback) {
      console.log(`[Swaps API] Creating minimal TokenInfo for discovered token: ${addressOrSymbol} (${symbolFallback})`)
      return {
        address: addressOrSymbol as `0x${string}`,
        symbol: symbolFallback,
        name: symbolFallback,
        decimals: decimals || 18, // Default to 18 decimals
      }
    }
  }

  // Fallback to symbol lookup (for backward compatibility)
  const symbolToUse = symbolFallback || addressOrSymbol
  const tokenBySymbol = getTokenBySymbol(symbolToUse, network)
  if (tokenBySymbol) {
    console.log(`[Swaps API] Resolved token by symbol: ${symbolToUse} -> ${tokenBySymbol.address}`)
    return tokenBySymbol
  }

  console.warn(`[Swaps API] Failed to resolve token: ${addressOrSymbol} / ${symbolFallback}`)
  return undefined
}

export async function POST(req: NextRequest) {
  try {
    // Parse request body
    const body = await req.json()
    const {
      tokenIn,          // Can be address (preferred) or symbol (legacy)
      tokenOut,         // Can be address (preferred) or symbol (legacy)
      tokenInSymbol,    // Optional: symbol fallback for address lookup
      tokenOutSymbol,   // Optional: symbol fallback for address lookup
      tokenInDecimals,  // Optional: decimals for discovered tokens
      tokenOutDecimals, // Optional: decimals for discovered tokens
      amountIn,
      slippageBPS,
      maxPriceImpactBPS,
      routingStrategy,
      network: networkParam
    } = body

    // Validate required fields
    if (!tokenIn || !tokenOut || !amountIn) {
      return NextResponse.json(
        { error: 'Missing required fields: tokenIn, tokenOut, amountIn' },
        { status: 400 }
      )
    }

    // Determine network (default to DEFAULT_NETWORK for backward compatibility)
    const network: NetworkKey = networkParam && networkParam in networks ? networkParam : DEFAULT_NETWORK
    console.log(`[Swaps API] Using network: ${network}, tokenIn: ${tokenIn}, tokenOut: ${tokenOut}`)

    // Create cache key based on request params (cache quotes for 5 seconds)
    // Use lowercase addresses for consistent cache keys
    const cacheKey = CACHE_KEYS.swapQuote(
      tokenIn.toLowerCase(),
      tokenOut.toLowerCase(),
      amountIn,
      slippageBPS || 50
    ) + `-${network}`
    const cached = getCached(cacheKey)

    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'X-Cache-Status': 'HIT',
          'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
        },
      })
    }

    // PRIORITY 1: Try on-chain quote first (direct from DexAggregator contract)
    // Resolve tokens by address first, then fall back to symbol
    // Pass decimals for discovered tokens not in static config
    const tokenInInfo = resolveToken(tokenIn, tokenInSymbol, network, tokenInDecimals)
    const tokenOutInfo = resolveToken(tokenOut, tokenOutSymbol, network, tokenOutDecimals)

    if (tokenInInfo && tokenOutInfo) {
      console.log(`[Swaps API] Trying on-chain quote on ${network}...`)

      // Select RPC URL based on network
      const rpcUrl = getRpcUrl(network)

      const onChainQuote = await getOnChainQuote(
        tokenInInfo,
        tokenOutInfo,
        BigInt(amountIn),
        rpcUrl,
        networks[network].viemChain,
        network
      )

      if (onChainQuote) {
        // On-chain quote success! Return it directly
        const transformedData = {
          expectedAmountOut: onChainQuote.expectedAmountOut.toString(),
          minAmountOut: onChainQuote.minAmountOut.toString(),
          priceImpactBPS: Math.round((Number(onChainQuote.expectedAmountOut - onChainQuote.minAmountOut) * 10000) / Number(onChainQuote.expectedAmountOut)),
          slippageBPS: onChainQuote.slippageBPS,
          warnings: [],
          estimatedGas: '200000', // Conservative estimate for DEX swap
          route: {
            router: onChainQuote.bestRouter,
            path: [tokenInInfo.symbol, tokenOutInfo.symbol], // Use symbols for display
            dexName: 'DexAggregator (On-Chain)',
          },
          pricing: {
            price: Number(onChainQuote.expectedAmountOut) / Number(amountIn),
            inversePrice: Number(amountIn) / Number(onChainQuote.expectedAmountOut),
            midPrice: Number(onChainQuote.expectedAmountOut) / Number(amountIn),
          },
        }

        // Cache the response
        setCached(cacheKey, transformedData, 5)

        console.log('[Swaps API] ✅ ON-CHAIN quote SUCCESS')

        return NextResponse.json(transformedData, {
          headers: {
            'X-Cache-Status': 'MISS',
            'X-Data-Source': 'ON-CHAIN',
            'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
          },
        })
      }

      console.log('[Swaps API] On-chain quote failed, falling back to backend API...')
    } else {
      console.log('[Swaps API] Token resolution failed, cannot get on-chain quote')
      if (!tokenInInfo) console.warn(`[Swaps API] Failed to resolve tokenIn: ${tokenIn}`)
      if (!tokenOutInfo) console.warn(`[Swaps API] Failed to resolve tokenOut: ${tokenOut}`)
    }

    // If we have resolved token info but on-chain failed, we can still try backend
    // Use resolved symbols for backend API (it might still use symbol lookup)
    const resolvedInSymbol = tokenInInfo?.symbol || tokenInSymbol || tokenIn
    const resolvedOutSymbol = tokenOutInfo?.symbol || tokenOutSymbol || tokenOut

    // FALLBACK: Use backend API if on-chain fails
    const requestBody = {
      tokenIn: resolvedInSymbol,   // Backend expects symbols
      tokenOut: resolvedOutSymbol, // Backend expects symbols
      amountIn,
      slippageBPS: slippageBPS || 50,
      maxPriceImpactBPS: maxPriceImpactBPS || 500,
      routingStrategy: routingStrategy || 'BEST_PRICE',
      network, // Pass network to backend
    }

    console.log('[Swaps API] Fetching quote from backend API:', requestBody)

    // Call backend API
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    }

    // Add API key if configured
    if (BACKEND_API_KEY) {
      headers['X-API-Key'] = BACKEND_API_KEY
    }

    const response = await fetch(`${BACKEND_API_URL}/api/swaps/quote`, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(10000), // 10 second timeout
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('[Swaps API] Backend error:', response.status, errorText)

      // IMPORTANT: Don't forward 404 from backend - it means "no liquidity", not "route not found"
      // Use 422 (Unprocessable Entity) for business logic errors, 502 for actual backend failures
      const clientStatus = response.status === 404 ? 422 : (response.status >= 500 ? 502 : response.status)

      return NextResponse.json(
        {
          error: 'Failed to fetch quote from backend',
          details: errorText,
          status: response.status,
          code: response.status === 404 ? 'NO_LIQUIDITY' : 'BACKEND_ERROR'
        },
        { status: clientStatus }
      )
    }

    const backendData = await response.json()
    console.log('[Swaps API] Quote fetched successfully')

    // Transform backend response to match frontend interface
    // NOTE: Some fields are missing from backend and use fallback values
    // See BACKEND_API_REQUIREMENTS.md for complete specification
    const transformedData = {
      // ✅ Available from backend
      expectedAmountOut: backendData.quote?.expectedAmountOut || backendData.expectedAmountOut || '0',
      minAmountOut: backendData.quote?.minAmountOut || backendData.minAmountOut || '0',
      priceImpactBPS: backendData.quote?.priceImpactBPS || backendData.priceImpactBPS || 0,
      slippageBPS: backendData.quote?.slippageBPS || backendData.slippageBPS || slippageBPS || 50,
      warnings: backendData.quote?.warnings || backendData.warnings || [],

      // ❌ TODO (Backend): Add `estimatedGas` field to response
      // Currently using hardcoded default of 150k gas units
      // Backend should return actual gas estimate from aggregator contract
      estimatedGas: backendData.quote?.estimatedGas || backendData.estimatedGas || '150000',

      route: {
        // ❌ TODO (Backend): Add `routerAddress` to route object
        // This is CRITICAL - frontend needs actual router address for swap execution
        // Backend should return the router adapter address from findBestRoute()
        router: backendData.quote?.route?.routerAddress || backendData.route?.router || '0x0000000000000000000000000000000000000000',

        // ❌ TODO (Backend): Add `path` array for multi-hop swaps
        // Currently assumes direct swap [tokenIn → tokenOut]
        // For indirect routes, should return full path like [WMON, USDT, YAKI]
        path: backendData.quote?.route?.path || [resolvedInSymbol, resolvedOutSymbol],

        // ✅ Available from backend
        dexName: backendData.quote?.route?.dexName || backendData.route?.dexName || 'Unknown DEX',
        poolAddress: backendData.quote?.route?.pairAddress || backendData.route?.poolAddress,
      },

      pricing: {
        // ✅ Available from backend
        price: parseFloat(backendData.quote?.effectivePrice || backendData.effectivePrice || '0'),

        // ❌ TODO (Backend): Add `inversePrice` to pricing object (optional)
        // Currently calculated frontend-side, but better if backend provides it
        // to avoid floating point precision issues
        inversePrice: backendData.quote?.pricing?.inversePrice ||
          (backendData.quote?.effectivePrice ? 1 / parseFloat(backendData.quote.effectivePrice) : 0),

        midPrice: parseFloat(backendData.quote?.effectivePrice || backendData.effectivePrice || '0'),
      },
    }

    // Cache the transformed response for 5 seconds
    setCached(cacheKey, transformedData, 5)

    return NextResponse.json(transformedData, {
      headers: {
        'X-Cache-Status': 'MISS',
        'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
      },
    })
  } catch (error: any) {
    console.error('[Swaps API] Error:', error)

    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return NextResponse.json(
        { error: 'Request timeout - backend API took too long to respond' },
        { status: 504 }
      )
    }

    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error.message || 'Unknown error'
      },
      { status: 500 }
    )
  }
}
