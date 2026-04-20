/**
 * Token Metadata Proxy
 * Securely proxies metadata requests to backend (description, website, social links).
 *
 * Caching:
 * - CDN s-maxage=300: Vercel CDN caches per address for 5 minutes
 * - In-process LRU cache: warm instances skip the backend roundtrip
 */
import { NextRequest, NextResponse } from "next/server"
import { getCached, setCached } from "@/lib/cache"
import { CACHE_KEYS, CACHE_TTL } from "@/lib/cache-keys"

const BACKEND_API_URL = process.env.BACKEND_API_URL || 'https://api.gwei.exchange'
const BACKEND_API_KEY = process.env.BACKEND_API_KEY || ''

const CDN_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
} as const

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  const { address } = await params

  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return NextResponse.json(
      { success: false, error: 'Invalid token address format' },
      { status: 400 }
    )
  }

  const cacheKey = CACHE_KEYS.tokenMetadata(address)
  const cached = getCached(cacheKey)

  if (cached) {
    return NextResponse.json(cached, {
      headers: { ...CDN_CACHE_HEADERS, "X-Cache-Status": "HIT" },
    })
  }

  try {
    const url = new URL(`/api/tokens/${address.toLowerCase()}/metadata`, BACKEND_API_URL)
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000)

    let data: unknown
    try {
      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(BACKEND_API_KEY && { 'X-API-Key': BACKEND_API_KEY }),
          'User-Agent': 'gwei-exchange-frontend',
        },
        signal: controller.signal,
      })

      if (!response.ok) {
        throw new Error(`Backend returned ${response.status}`)
      }

      data = await response.json()
    } finally {
      clearTimeout(timeoutId)
    }

    setCached(cacheKey, data, CACHE_TTL.tokenMetadata)

    return NextResponse.json(data, {
      headers: { ...CDN_CACHE_HEADERS, "X-Cache-Status": "MISS" },
    })
  } catch (error) {
    // Return empty metadata gracefully — missing metadata is not a fatal error
    const empty = {
      success: true,
      data: {
        description: null,
        website: null,
        twitter: null,
        telegram: null,
        discord: null,
        logoUrl: null,
        deployedAt: null,
        deployerAddress: null,
        tags: null,
        category: null,
      },
    }
    return NextResponse.json(empty, {
      headers: { "X-Cache-Status": "ERROR" },
    })
  }
}
