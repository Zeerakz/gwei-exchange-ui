/**
 * Token Search Proxy
 * Proxies to backend /api/tokens/search with API key hidden from client.
 * Enables server-side search across ALL tokens (6016+) in the database.
 *
 * Query params:
 *   q     - search query (min 2 chars: symbol, name, or address)
 *   limit - max results (default 50, max 50)
 */
import { NextRequest, NextResponse } from "next/server"

export const dynamic = 'force-dynamic'

const BACKEND_API_URL = process.env.BACKEND_API_URL || 'https://api.gwei.exchange'
const BACKEND_API_KEY = process.env.BACKEND_API_KEY || ''

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q') || ''
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get('limit') || '50'), 50)

  // Backend requires minimum 2 chars
  if (q.trim().length < 2) {
    return NextResponse.json({
      success: true,
      data: { query: q, tokens: [], count: 0 }
    })
  }

  try {
    const url = new URL('/api/tokens/search', BACKEND_API_URL)
    url.searchParams.set('q', q)
    url.searchParams.set('limit', String(limit))

    const response = await fetch(url.toString(), {
      headers: {
        'Content-Type': 'application/json',
        ...(BACKEND_API_KEY && { 'X-API-Key': BACKEND_API_KEY }),
        'User-Agent': 'gwei-exchange-frontend',
      },
      signal: AbortSignal.timeout(8000),
    })

    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`)
    }

    const data = await response.json()
    return NextResponse.json(data, {
      headers: {
        // Short cache - search results should be reasonably fresh
        'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=20',
      },
    })
  } catch (error) {
    console.error('[/api/tokens/search] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Search failed', data: { tokens: [], count: 0 } },
      { status: 500 }
    )
  }
}
