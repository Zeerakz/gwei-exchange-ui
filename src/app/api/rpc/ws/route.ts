import { NextRequest, NextResponse } from "next/server"
import { env } from "@/env.mjs"

// WebSocket proxy endpoint info
// Note: WebSocket proxying in Next.js requires custom server setup
// This endpoint provides WS connection details for client

const NETWORK_WS_URLS: Record<string, string> = {
  sepolia: `wss://eth-sepolia.g.alchemy.com/v2/${env.ALCHEMY_API_KEY}`,
  monad: `wss://monad-testnet.g.alchemy.com/v2/${env.ALCHEMY_API_KEY}`,
}

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams
  const network = searchParams.get("network")

  if (!network || !NETWORK_WS_URLS[network]) {
    return NextResponse.json(
      { error: "Invalid or missing network parameter" },
      { status: 400 }
    )
  }

  // Return WebSocket URL for direct client connection
  // Note: This exposes the Alchemy key in the URL, but it's necessary for WS
  return NextResponse.json({
    wsUrl: NETWORK_WS_URLS[network],
    network,
  })
}
