import { NextRequest, NextResponse } from "next/server"
import { Address, createPublicClient, erc20Abi, http } from "viem"
import { networks, DEFAULT_NETWORK, NetworkKey } from "@/config/network"
import { fetchTokensFromBackend } from "@/lib/token-registry"
import { env } from "@/env.mjs"

// Force dynamic rendering for this API route
export const dynamic = 'force-dynamic'

/**
 * GET /api/balances
 *
 * Fetch token balances for a wallet address
 *
 * Query params:
 * - address: Wallet address (required)
 * - tokenAddresses: Comma-separated token addresses (optional, defaults to all tokens)
 *
 * Example:
 * /api/balances?address=0x123...&tokenAddresses=0xabc...,0xdef...
 *
 * Response:
 * {
 *   address: "0x123...",
 *   balances: [
 *     {
 *       tokenAddress: "0xabc...",
 *       symbol: "WMON",
 *       name: "Wrapped MON",
 *       decimals: 18,
 *       balance: "1250000000000000000", // raw balance
 *       formatted: "1.25", // human-readable
 *       usdValue: 1.25
 *     }
 *   ],
 *   totalUsdValue: 1.25,
 *   timestamp: "2025-01-05T..."
 * }
 */

export interface BalanceResponse {
  address: Address
  balances: TokenBalance[]
  totalUsdValue: number
  timestamp: string
}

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

// Simple in-memory cache
const cache = new Map<string, { data: BalanceResponse; timestamp: number }>()
const CACHE_TTL = 10000 // 10 seconds

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl
    const walletAddress = searchParams.get("address")
    const tokenAddressesParam = searchParams.get("tokenAddresses")

    // Validate wallet address
    if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      return NextResponse.json(
        { error: "Invalid or missing wallet address" },
        { status: 400 }
      )
    }

    // Get network from query params (default to DEFAULT_NETWORK)
    const networkParam = searchParams.get("network") as NetworkKey | null
    const network = networkParam && networkParam in networks ? networkParam : DEFAULT_NETWORK

    // Parse token addresses filter
    const requestedTokenAddresses = tokenAddressesParam
      ? tokenAddressesParam.split(",").map(addr => addr.toLowerCase() as Address)
      : null

    // Check cache (include network in cache key)
    const cacheKey = `${walletAddress}-${network}-${tokenAddressesParam || "all"}`
    const cached = cache.get(cacheKey)
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json(cached.data, {
        headers: {
          "X-Cache-Status": "HIT",
          "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20",
        },
      })
    }

    // Create public client - Server-side direct RPC (not proxy like client-side)
    // Note: createProxyTransport doesn't work in server-side API routes
    const isMonad = network === "monad-testnet" || network === "monad-mainnet"
    const rpcUrl = isMonad
      ? (network === "monad-mainnet"
          ? "https://rpc.monad.xyz"
          : `https://monad-testnet.g.alchemy.com/v2/${env.ALCHEMY_API_KEY}`)
      : `https://eth-sepolia.g.alchemy.com/v2/${env.ALCHEMY_API_KEY}`

    console.log(`[Balances API] Using network: ${network}, RPC: ${rpcUrl.replace(env.ALCHEMY_API_KEY || '', '***')}`)

    const publicClient = createPublicClient({
      chain: networks[network].viemChain,
      transport: http(rpcUrl)
    })

    // Get network-specific token list from backend
    const networkTokenList = await fetchTokensFromBackend(network)

    // Filter tokens to fetch
    // If specific tokens requested, use those; otherwise fetch ALL tokens from TOKEN_LIST
    // This ensures any token the user swapped will show up in portfolio
    const tokensToFetch = requestedTokenAddresses
      ? networkTokenList.filter(t =>
          requestedTokenAddresses.includes(t.address.toLowerCase() as Address)
        )
      : networkTokenList // Fetch ALL tokens, not just priority ones

    const balances: TokenBalance[] = []
    let totalUsdValue = 0

    // Fetch real prices from backend market data API
    const tokenPrices: Record<string, number> = {}
    try {
      const backendUrl = process.env.BACKEND_API_URL || 'https://api.gwei.exchange'
      const priceRes = await fetch(`${backendUrl}/api/tokens/prices`, {
        headers: { 'Content-Type': 'application/json' },
        next: { revalidate: 60 }, // Cache prices for 60 seconds
      })
      if (priceRes.ok) {
        const priceData = await priceRes.json()
        // Expected format: { prices: { MON: 1.00, WETH: 3500, ... } } or array
        if (priceData?.prices) {
          Object.assign(tokenPrices, priceData.prices)
        } else if (Array.isArray(priceData)) {
          priceData.forEach((p: { symbol: string; priceUSD?: number; price?: number }) => {
            tokenPrices[p.symbol] = p.priceUSD || p.price || 0
          })
        }
      }
    } catch {
      console.warn('[Balances API] Failed to fetch prices from backend, using fallbacks')
    }

    // Fallback prices for stablecoins and common tokens if not fetched
    const fallbackPrices: Record<string, number> = {
      USDC: 1.00, USDT: 1.00, USDT0: 1.00, DAI: 1.00, tUSDC: 1.00, tUSDC2: 1.00,
      tUSDT: 1.00, tDAI: 1.00,
    }
    const mockPrices = { ...fallbackPrices, ...tokenPrices }

    // Separate native and ERC20 tokens
    const nativeToken = tokensToFetch.find(t => t.isNative)
    const erc20Tokens = tokensToFetch.filter(t => !t.isNative)

    // ✅ OPTIMIZED: Fetch native balance separately (can't be batched)
    let nativeBalance: bigint = 0n
    if (nativeToken) {
      try {
        nativeBalance = await publicClient.getBalance({
          address: walletAddress as Address
        })
      } catch (error) {
        console.error('[Balances API] Failed to fetch native balance:', error)
      }
    }

    // ✅ OPTIMIZED: Batch all ERC20 balances in ONE multicall (N calls → 1 call)
    let erc20Results: { status: 'success' | 'failure'; result?: bigint; error?: Error }[] = []

    if (erc20Tokens.length > 0) {
      console.log(`[Balances API] Multicall batching ${erc20Tokens.length} token balance queries`)

      const contracts = erc20Tokens.map(token => ({
        address: token.address as Address,
        abi: erc20Abi,
        functionName: 'balanceOf' as const,
        args: [walletAddress as Address],
      }))

      try {
        erc20Results = await publicClient.multicall({
          contracts,
          allowFailure: true // Continue even if some calls fail
        }) as { status: 'success' | 'failure'; result?: bigint; error?: Error }[]
      } catch (error) {
        console.error('[Balances API] Multicall failed, falling back to empty results:', error)
        // If multicall itself fails, treat all as failures
        erc20Results = erc20Tokens.map(() => ({ status: 'failure' as const }))
      }
    }

    // Process native token balance
    if (nativeToken) {
      const formatted = (Number(nativeBalance) / Math.pow(10, nativeToken.decimals)).toFixed(6)
      const formattedNumber = parseFloat(formatted)
      const usdPrice = mockPrices[nativeToken.symbol] || 0
      const usdValue = formattedNumber * usdPrice
      totalUsdValue += usdValue

      balances.push({
        tokenAddress: nativeToken.address,
        symbol: nativeToken.symbol,
        name: nativeToken.name,
        decimals: nativeToken.decimals,
        balance: nativeBalance.toString(),
        formatted,
        usdValue,
        isNative: true,
      })
    }

    // Process ERC20 token balances from multicall results
    for (let i = 0; i < erc20Tokens.length; i++) {
      const token = erc20Tokens[i]
      const result = erc20Results[i]

      let rawBalance: bigint = 0n
      if (result?.status === 'success' && result.result !== undefined) {
        rawBalance = result.result
      }

      const formatted = (Number(rawBalance) / Math.pow(10, token.decimals)).toFixed(6)
      const formattedNumber = parseFloat(formatted)
      const usdPrice = mockPrices[token.symbol] || 0
      const usdValue = formattedNumber * usdPrice
      totalUsdValue += usdValue

      balances.push({
        tokenAddress: token.address,
        symbol: token.symbol,
        name: token.name,
        decimals: token.decimals,
        balance: rawBalance.toString(),
        formatted,
        usdValue,
        isNative: false,
      })
    }

    console.log(`[Balances API] Fetched ${balances.length} token balances (1 native + ${erc20Tokens.length} ERC20 via multicall)`)

    const response: BalanceResponse = {
      address: walletAddress as Address,
      balances,
      totalUsdValue,
      timestamp: new Date().toISOString(),
    }

    // Cache response
    cache.set(cacheKey, { data: response, timestamp: Date.now() })

    return NextResponse.json(response, {
      headers: {
        "X-Cache-Status": "MISS",
        "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20",
      },
    })
  } catch (error) {
    console.error("[Balances API] Error:", error)
    return NextResponse.json(
      { error: "Failed to fetch balances" },
      { status: 500 }
    )
  }
}
