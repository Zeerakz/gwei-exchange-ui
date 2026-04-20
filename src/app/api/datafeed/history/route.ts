import { NextRequest } from "next/server"

// Server-side: Use backend UDF endpoint directly with authentication.
// This mirrors what the admin chart does at api.gwei.exchange/admin/#chart.
// The backend's /udf/history endpoint:
//   - Parses pipe-delimited symbols: "SYMBOL|TOKEN_ADDRESS|PAIR_ADDRESS|QUOTE"
//   - Resolves pairs by TOKEN ADDRESS (not symbol) — prevents symbol-collision issues
//   - Generates real OHLCV candles from dex_pool_swaps via OhlcvCandleService
const BACKEND_UDF_URL = process.env.BACKEND_API_URL || 'https://api.gwei.exchange'
const BACKEND_API_KEY = process.env.BACKEND_API_KEY || ''

export async function GET(req: NextRequest) {
  // Pass all query params through to the backend UDF history endpoint unchanged.
  // Params: symbol, resolution, from, to, countback (standard UDF protocol)
  const params = req.nextUrl.searchParams.toString()
  const url = `${BACKEND_UDF_URL}/udf/history?${params}`

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'gwei-exchange-datafeed',
        ...(BACKEND_API_KEY && { 'X-API-Key': BACKEND_API_KEY }),
      },
      signal: AbortSignal.timeout(15000),
      cache: 'no-store',
    })

    const data = await response.json()
    return Response.json(data)
  } catch (error) {
    console.error('[datafeed/history] Proxy error:', error)
    return Response.json({ s: 'error' }, { status: 500 })
  }
}
