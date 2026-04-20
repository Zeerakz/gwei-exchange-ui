/**
 * Secure Market Data Proxy
 * Hides API key from client, fetches from backend API.
 *
 * Performance notes:
 * - Cache-Control s-maxage=30: Vercel CDN caches per URL for 30s → subsequent requests <50ms
 * - In-process LRU cache: warm serverless instances skip the backend roundtrip entirely
 */
import { NextRequest, NextResponse } from "next/server"
import { getCached, setCached } from "@/lib/cache"
import { CACHE_KEYS, CACHE_TTL } from "@/lib/cache-keys"

// Server-side only — not exposed to client
const BACKEND_API_URL = process.env.BACKEND_API_URL || 'https://api.gwei.exchange'
const BACKEND_API_KEY = process.env.BACKEND_API_KEY || ''

// Standard CDN caching headers — Vercel CDN caches per URL (including query params)
const CDN_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
} as const

async function fetchBackendMarketData(params?: { limit?: number; offset?: number }) {
  const url = new URL('/api/price-feed/tokens/market', BACKEND_API_URL)

  if (params?.limit) url.searchParams.set('limit', String(params.limit))
  if (params?.offset) url.searchParams.set('offset', String(params.offset))

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 25000)

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(BACKEND_API_KEY && { 'X-API-Key': BACKEND_API_KEY }),
        'User-Agent': 'gwei-exchange-frontend'
      },
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`Backend API returned ${response.status}: ${response.statusText}`)
    }

    return await response.json()
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function GET(req: NextRequest) {
  try {
    const limit = parseInt(req.nextUrl.searchParams.get('limit') || '100')
    const offset = parseInt(req.nextUrl.searchParams.get('offset') || '0')

    // In-process cache (warm edge worker — skips backend roundtrip)
    const cacheKey = CACHE_KEYS.marketData() + `:${limit}:${offset}`
    const cached = getCached(cacheKey)

    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          ...CDN_CACHE_HEADERS,
          "X-Cache-Status": "HIT",
        },
      })
    }

    const data = await fetchBackendMarketData({ limit, offset })
    setCached(cacheKey, data, CACHE_TTL.marketData)

    return NextResponse.json(data, {
      headers: {
        ...CDN_CACHE_HEADERS,
        "X-Cache-Status": "MISS",
        "X-Data-Source": "BACKEND",
      },
    })
  } catch (error) {
    console.error('Error in market proxy:', error)

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch market data',
        data: { tokens: [] },
        pagination: { total: 0, limit: 0, offset: 0 }
      },
      {
        status: 500,
        headers: {
          "X-Data-Source": "ERROR",
        }
      }
    )
  }
}
