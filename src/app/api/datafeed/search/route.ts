import { NextRequest } from "next/server"
import { MONAD_TOKENS } from "@/config/tokens"

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("query") || ""
  const limit = parseInt(req.nextUrl.searchParams.get("limit") || "10")
  
  // Search through tokens by symbol and name
  const searchResults = Object.entries(MONAD_TOKENS)
    .filter(([symbol, token]) => {
      const queryLower = query.toLowerCase()
      return (
        symbol.toLowerCase().includes(queryLower) ||
        token.name.toLowerCase().includes(queryLower)
      )
    })
    .slice(0, limit)
    .map(([symbol, token]) => ({
      symbol: symbol,
      full_name: `MONAD:${symbol}`,
      description: token.name,
      exchange: "MONAD",
      ticker: symbol,
      type: "crypto"
    }))

  return Response.json(searchResults)
}