import { NextRequest } from "next/server"
import { getTokenBySymbol, fetchTokensFromBackend } from "@/lib/token-registry"

export async function GET(req: NextRequest) {
  const symbolParam = req.nextUrl.searchParams.get("symbol") || "MON"

  // Extract symbol from format:
  // New format: "SYMBOL|TOKEN_ADDRESS|PAIR_ADDRESS" (e.g., "YAKI|0xfe140e1d...|0xc0ce32...")
  // Legacy format: "SYMBOL|TOKEN_ADDRESS" (e.g., "YAKI|0xfe140e1d...")
  // Fallback: "SYMBOL" (e.g., "YAKI")
  const parts = symbolParam.split('|')
  const symbol = parts[0] || "MON"
  const tokenAddress = parts[1] || null
  const pairAddress = parts[2] || null

  console.log(`[TradingView/symbols] Request: symbolParam=${symbolParam}, symbol=${symbol}, tokenAddress=${tokenAddress || 'N/A'}, pairAddress=${pairAddress || 'N/A'}`)

  // Try to get token from registry first
  let token = getTokenBySymbol(symbol)

  // If not found, try fetching from backend to populate registry
  if (!token) {
    console.log(`[TradingView/symbols] Token ${symbol} not in registry, fetching from backend...`)
    await fetchTokensFromBackend()
    token = getTokenBySymbol(symbol)
  }

  // If still not found, return minimal info to allow chart to load
  if (!token) {
    console.warn(`[TradingView/symbols] Token not found for symbol: ${symbol}, using fallback`)
    // Return minimal valid response instead of 404 to prevent chart errors
    return Response.json({
      name: symbol,
      ticker: symbolParam,
      description: `${symbol} Token`,
      type: "crypto",
      session: "24x7",
      exchange: "MONAD",
      listed_exchange: "Monad Exchange",
      timezone: "Etc/UTC",
      minmov: 1,
      pricescale: 100000,
      has_intraday: true,
      has_daily: true,
      has_weekly_and_monthly: true,
      supported_resolutions: ["1", "5", "15", "30", "60", "1D", "1W", "1M"],
      volume_precision: 0,
      data_status: "streaming",
      currency_code: "USD",
    })
  }

  // Determine pricescale based on expected price range
  let pricescale = 100000; // Default for tokens like MON (~$2)

  if (symbol === "USDC" || symbol === "USDT" || symbol === "monUSD") {
    pricescale = 10000; // Stablecoins
  } else if (["YAKI", "DAK", "CHOG"].includes(symbol)) {
    pricescale = 1000000; // Lower priced tokens
  }

  // IMPORTANT: Return the original symbolParam as ticker so TradingView passes it back to history endpoint
  return Response.json({
    name: symbol,
    ticker: symbolParam,  // Keep original format "SYMBOL|ADDRESS"
    description: `${token.name} (${token.symbol})`,
    type: "crypto",
    session: "24x7",
    exchange: "MONAD",
    listed_exchange: "Monad Exchange",
    timezone: "Etc/UTC",
    minmov: 1,
    pricescale: pricescale,
    has_intraday: true,
    has_daily: true,
    has_weekly_and_monthly: true,
    supported_resolutions: ["1", "5", "15", "30", "60", "1D", "1W", "1M"],
    volume_precision: 0,
    data_status: "streaming",
    currency_code: "USD",
  })
}
