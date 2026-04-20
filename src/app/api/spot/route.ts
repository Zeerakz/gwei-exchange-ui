import { NextRequest, NextResponse } from "next/server"
import { getCached, setCached } from "@/lib/cache"
import { CACHE_KEYS, CACHE_TTL } from "@/lib/cache-keys"

// Disable Next.js default static caching for this route
export const dynamic = 'force-dynamic'
export const revalidate = 0

// Server-side only - tidak exposed ke client
const BACKEND_API_URL = process.env.BACKEND_API_URL || 'https://api.gwei.exchange'
const BACKEND_API_KEY = process.env.BACKEND_API_KEY || ''

/**
 * Fetch MON/USD price for orderbook conversion
 * Orderbook from Kuru is in MON terms, need this to convert to USD
 */
async function fetchMonUsdPrice(): Promise<number> {
  try {
    // Try to get WMON price from our backend
    const url = `${BACKEND_API_URL}/api/tokens/list?limit=10`
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(BACKEND_API_KEY && { 'X-API-Key': BACKEND_API_KEY }),
      },
      signal: AbortSignal.timeout(3000)
    })

    if (!response.ok) return 0.018 // Default fallback

    const result = await response.json()
    if (!result.success || !result.data?.tokens) return 0.018

    // Find WMON token
    const wmon = result.data.tokens.find((t: any) =>
      t.symbol.toUpperCase() === 'WMON'
    )

    if (wmon?.price) {
      const price = parseFloat(wmon.price)
      console.log(`[/api/spot] MON/USD price: $${price}`)
      return price
    }

    return 0.018 // Default fallback
  } catch (error) {
    console.error('[/api/spot] Failed to fetch MON price:', error)
    return 0.018 // Default fallback
  }
}

interface TokenLookupResult {
  pairAddress: string | null
  symbol: string
  address: string
  price: string | null
  priceChange: string | null
  volume: string | null
}

/**
 * Fallback: Get pair address from pairs API when primaryPair is null
 */
async function getPairFromPairsAPI(tokenAddress: string, symbol: string): Promise<string | null> {
  try {
    const url = `${BACKEND_API_URL}/api/price-feed/pairs?limit=500`
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(BACKEND_API_KEY && { 'X-API-Key': BACKEND_API_KEY }),
      },
      signal: AbortSignal.timeout(5000)
    })

    if (!response.ok) return null

    const result = await response.json()
    if (!result.success || !result.data?.pairs) return null

    // Find pair where token is either token0 or token1
    // Check by address first (more reliable), then by symbol
    const normalizedAddress = tokenAddress.toLowerCase()
    const normalizedSymbol = symbol.toUpperCase()

    const pair = result.data.pairs.find((p: any) => {
      const token0Addr = p.token0Address?.toLowerCase()
      const token1Addr = p.token1Address?.toLowerCase()
      const token0Sym = p.token0?.toUpperCase()
      const token1Sym = p.token1?.toUpperCase()

      // Match by address or symbol
      return token0Addr === normalizedAddress ||
             token1Addr === normalizedAddress ||
             token0Sym === normalizedSymbol ||
             token1Sym === normalizedSymbol
    })

    if (pair?.address) {
      console.log(`[/api/spot] Found pair from pairs API: ${pair.address} for ${symbol}`)
      return pair.address
    }

    return null
  } catch (error) {
    console.error(`[/api/spot] Failed to get pair from pairs API:`, error)
    return null
  }
}

// Cache token→pair mappings for 5 minutes (pair addresses rarely change)
const PAIR_CACHE_TTL = 5 * 60 * 1000

/**
 * Get primary pair address for a token using search endpoint
 * Uses /api/tokens/search (lightweight) with address preference over symbol
 */
async function getPairAddressForToken(symbol: string, address?: string, retries = 1): Promise<TokenLookupResult | null> {
  // Check pair cache first (longer TTL than spot data cache)
  const pairCacheKey = `pair:${address?.toLowerCase() || symbol}`
  const cachedPair = getCached<TokenLookupResult>(pairCacheKey)
  if (cachedPair) {
    console.log(`[/api/spot] Pair cache HIT for ${address || symbol}`)
    return cachedPair
  }

  // Prefer address lookup (unique), fallback to symbol
  const lookupQuery = address || symbol

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const url = `${BACKEND_API_URL}/api/tokens/search?q=${encodeURIComponent(lookupQuery)}&limit=1`
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...(BACKEND_API_KEY && { 'X-API-Key': BACKEND_API_KEY }),
        },
        signal: AbortSignal.timeout(5000)
      })

      if (!response.ok) {
        if (attempt < retries) {
          console.log(`[/api/spot] Retry ${attempt + 1}/${retries} for getPairAddressForToken`)
          await new Promise(r => setTimeout(r, 500))
          continue
        }
        return null
      }

      const result = await response.json()
      if (!result.success || !result.data?.tokens?.length) {
        if (attempt < retries) {
          await new Promise(r => setTimeout(r, 500))
          continue
        }
        return null
      }

      const token = result.data.tokens[0]
      const lookupResult: TokenLookupResult = {
        pairAddress: token.primaryPair?.pairAddress || null,
        symbol: token.symbol,
        address: token.address,
        price: token.price || null,
        priceChange: token.priceChange || null,
        volume: token.volume || null,
      }

      // Cache pair mapping with longer TTL
      setCached(pairCacheKey, lookupResult, PAIR_CACHE_TTL)

      return lookupResult
    } catch (error) {
      console.error(`[/api/spot] Failed to get pair address for ${lookupQuery} (attempt ${attempt + 1}):`, error)
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 500))
        continue
      }
      return null
    }
  }
  return null
}

/**
 * Fetch real-time price data from backend API using pairAddress
 */
async function fetchRealPriceData(pairAddress: string) {
  try {
    const url = `${BACKEND_API_URL}/api/price-feed/realtime/${pairAddress}?priceFormat=usd`
    console.log(`[/api/spot] Fetching price for pair: ${pairAddress} (priceFormat=usd)`)

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(BACKEND_API_KEY && { 'X-API-Key': BACKEND_API_KEY }),
        'User-Agent': 'gwei-exchange-frontend'
      },
      signal: AbortSignal.timeout(5000)
    })

    console.log(`[/api/spot] Response status: ${response.status}`)

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[/api/spot] API Error:`, errorText)
      return null
    }

    const result = await response.json()
    console.log(`[/api/spot] ✅ SUCCESS: Got price data`)

    if (result.success && result.data) {
      return result.data
    }

    return null
  } catch (error) {
    console.error(`[/api/spot] ❌ FAILED to fetch price:`, error)
    return null
  }
}

/**
 * Fetch real orderbook from Kuru via our proxy API
 */
async function fetchKuruOrderbook(symbol: string) {
  try {
    // Use internal API to avoid CORS and keep Kuru API hidden
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const url = `${baseUrl}/api/orderbook?symbol=${symbol}`

    const response = await fetch(url, {
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(5000)
    })

    if (!response.ok) {
      console.log(`[/api/spot] Orderbook API returned ${response.status}`)
      return null
    }

    const result = await response.json()

    if (result.success && result.orderBook) {
      console.log(`[/api/spot] ✅ Got real orderbook: ${result.orderBook.buy?.length || 0} bids, ${result.orderBook.sell?.length || 0} asks`)
      return result.orderBook
    }

    return null
  } catch (error) {
    console.error('[/api/spot] Failed to fetch Kuru orderbook:', error)
    return null
  }
}

/**
 * Generate fallback order book based on current price (if Kuru unavailable)
 * Generates enough orders to test scrolling behavior
 */
function generateFallbackOrderBook(currentPrice: number) {
  const buyOrders = []
  const sellOrders = []

  // Generate 50 buy orders below current price for scrollable orderbook
  for (let i = 0; i < 50; i++) {
    const priceOffset = (i + 1) * 0.0005 // 0.05% steps
    const price = currentPrice * (1 - priceOffset)
    const volume = Math.random() * 100 + 50
    buyOrders.push({ price, volume })
  }

  // Generate 50 sell orders above current price for scrollable orderbook
  for (let i = 0; i < 50; i++) {
    const priceOffset = (i + 1) * 0.0005 // 0.05% steps
    const price = currentPrice * (1 + priceOffset)
    const volume = Math.random() * 100 + 50
    sellOrders.push({ price, volume })
  }

  return {
    buy: buyOrders,
    sell: sellOrders
  }
}

/**
 * Generate recent trades based on current price
 */
function generateRecentTrades(currentPrice: number, symbol: string) {
  const trades = []
  const now = Date.now()

  for (let i = 0; i < 50; i++) {
    const direction = Math.random() > 0.5 ? 'buy' : 'sell'
    const priceVariation = (Math.random() - 0.5) * 0.002 // ±0.1%
    const price = currentPrice * (1 + priceVariation)
    const volume = Math.random() * 10 + 1
    const timestamp = now - (i * 5000) // 5 seconds apart

    trades.push({
      id: `trade-${i}`,
      direction,
      price,
      volume,
      timestamp,
      trader: `0x${Math.random().toString(16).substr(2, 8)}`
    })
  }

  return trades
}

export async function GET(req: NextRequest) {
  try {
    // Get address and symbol from query params
    // Address is preferred (unique), symbol is fallback
    const address = req.nextUrl.searchParams.get('address') || undefined
    const symbol = req.nextUrl.searchParams.get('symbol')?.toUpperCase() || 'WMON'

    console.log(`[/api/spot] Request for address: ${address || 'N/A'}, symbol: ${symbol}`)

    // Use address for cache key if available, otherwise symbol
    const cacheKeyId = address?.toLowerCase() || symbol
    const cacheKey = CACHE_KEYS.spotPair(cacheKeyId)
    const cached = getCached(cacheKey)

    if (cached) {
      console.log(`[/api/spot] Cache HIT for ${cacheKeyId}`)
      return NextResponse.json(cached, {
        headers: {
          "X-Cache-Status": "HIT",
          "X-Data-Source": "REAL",
          "Cache-Control": "public, s-maxage=5, stale-while-revalidate=10",
        },
      })
    }

    // Step 1: Get pairAddress for this token (prefers address over symbol)
    const tokenResult = await getPairAddressForToken(symbol, address)

    if (!tokenResult) {
      console.error(`[/api/spot] ❌ Token not found: ${address || symbol}`)
      return NextResponse.json(
        {
          success: false,
          error: `Token ${address || symbol} not found in market data. Try refreshing.`,
          symbol,
        },
        {
          status: 503,
          headers: {
            "X-Data-Source": "ERROR",
            "X-Error-Type": "TOKEN_NOT_FOUND",
            "Retry-After": "2",
          },
        }
      )
    }

    let { pairAddress, symbol: resolvedSymbol, address: resolvedAddress } = tokenResult

    // Fallback: If primaryPair is null, try to find pair from pairs API
    if (!pairAddress) {
      console.log(`[/api/spot] primaryPair is null for ${resolvedSymbol}, trying pairs API fallback...`)
      pairAddress = await getPairFromPairsAPI(resolvedAddress, resolvedSymbol)
    }

    // Step 2: Get price data
    let currentPrice = 0
    let volume24h = 0
    let priceChange24h = 0
    let high24h = 0
    let low24h = 0
    let dataSource = 'REAL'
    let ticker = `${resolvedSymbol}/USDC`

    if (pairAddress) {
      console.log(`[/api/spot] Found token: ${resolvedSymbol} (${resolvedAddress}) -> pair: ${pairAddress}`)

      // Fetch real price data using pairAddress
      const realData = await fetchRealPriceData(pairAddress)

      if (realData) {
        currentPrice = parseFloat(realData.price)
        volume24h = parseFloat(realData.volumeUSD24h || realData.volume24h || '0')
        priceChange24h = parseFloat(realData.priceChange24h || '0')
        high24h = currentPrice
        low24h = currentPrice

        if (realData.high24h && realData.low24h) {
          high24h = parseFloat(realData.high24h)
          low24h = parseFloat(realData.low24h)
        }

        ticker = realData.pair || ticker
      } else {
        console.log(`[/api/spot] Realtime price failed for pair ${pairAddress}, falling back to search price`)
        // Fall through to use search price below
      }
    }

    // Fallback: use price from token search if realtime data unavailable
    if (currentPrice === 0 && tokenResult.price) {
      const searchPrice = parseFloat(tokenResult.price)
      if (searchPrice > 0) {
        console.log(`[/api/spot] Using search price for ${resolvedSymbol}: $${searchPrice}`)
        currentPrice = searchPrice
        priceChange24h = parseFloat(tokenResult.priceChange || '0')
        volume24h = parseFloat(tokenResult.volume || '0')
        high24h = currentPrice
        low24h = currentPrice
        dataSource = 'SEARCH'
      }
    }

    // If still no price at all, return 503
    if (currentPrice === 0) {
      console.error(`[/api/spot] ❌ No price data available for ${resolvedSymbol}`)
      return NextResponse.json(
        {
          success: false,
          error: `No price data available for ${resolvedSymbol}. The token may not have active trading.`,
          symbol: resolvedSymbol,
        },
        {
          status: 503,
          headers: {
            "X-Data-Source": "ERROR",
            "X-Error-Type": "NO_PRICE_DATA",
            "Retry-After": "5",
          },
        }
      )
    }

    // Fetch MON/USD price for orderbook conversion (Kuru orderbook is in MON terms)
    const monUsdPrice = await fetchMonUsdPrice()

    // Try to get real orderbook from Kuru, fallback to generated if unavailable
    const kuruOrderbook = await fetchKuruOrderbook(resolvedSymbol)
    const orderBook = kuruOrderbook || generateFallbackOrderBook(currentPrice)

    // Generate trades (Kuru doesn't provide trade history in L2 book)
    const trades = generateRecentTrades(currentPrice, resolvedSymbol)

    const responseData = {
      trades,
      orderBook,
      orderBookSource: kuruOrderbook ? 'kuru' : 'generated',
      currentPrice,
      monUsdPrice, // MON/USD price for orderbook conversion
      symbol: resolvedSymbol,
      address: resolvedAddress, // Include resolved address
      ticker,
      pairAddress: pairAddress || null, // null if no pair found
      stats: {
        priceChange24h,
        volume24h,
        high24h,
        low24h
      }
    }

    // Cache the response
    setCached(cacheKey, responseData, CACHE_TTL.spotPair)

    return NextResponse.json(responseData, {
      headers: {
        "X-Cache-Status": "MISS",
        "X-Data-Source": dataSource,
        "X-Orderbook-Source": kuruOrderbook ? "kuru" : "generated",
        ...(pairAddress && { "X-Pair-Address": pairAddress }),
        "Cache-Control": "public, s-maxage=5, stale-while-revalidate=10",
      },
    })
  } catch (error) {
    const symbol = req.nextUrl.searchParams.get('symbol')?.toUpperCase() || 'WMON'
    console.error(`[/api/spot] ❌ CRITICAL ERROR for ${symbol}:`, error)

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        symbol,
        details: 'Failed to fetch spot data from backend API. Check server logs.',
      },
      {
        status: 500,
        headers: {
          "X-Data-Source": "ERROR",
          "X-Error-Type": "EXCEPTION",
        },
      }
    )
  }
}
