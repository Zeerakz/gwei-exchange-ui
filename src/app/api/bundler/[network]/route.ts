import { NextRequest, NextResponse } from "next/server"
import { env } from "@/env.mjs"

// Map network names to Pimlico endpoints
const BUNDLER_MAP: Record<string, string> = {
  sepolia: "sepolia",
  monad: "10143", // Monad chain ID
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ network: string }> }
) {
  try {
    const { network } = await params

    // Validate network
    if (!network || !BUNDLER_MAP[network]) {
      return NextResponse.json(
        { error: "Invalid or missing network parameter" },
        { status: 400 }
      )
    }

    const body = await req.json()
    const { method, params: rpcParams, id = 1 } = body

    // Use Pimlico API key from server-side env (SECURE)
    const pimlicoKey = env.PIMLICO_API_KEY || "demo"
    const pimlicoNetwork = BUNDLER_MAP[network]
    const pimlicoUrl = `https://api.pimlico.io/v2/${pimlicoNetwork}/rpc?apikey=${pimlicoKey}`

    // Forward request to Pimlico with timeout
    const response = await fetch(pimlicoUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        params: rpcParams || [],
      }),
      signal: AbortSignal.timeout(10000) // 10 second timeout
    })

    if (!response.ok) {
      throw new Error(`Pimlico API error: ${response.statusText}`)
    }

    const data = await response.json()

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Bundler proxy error:", error)
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: "Internal bundler error"
        },
        id: 1
      },
      { status: 500 }
    )
  }
}

// SECURITY: Get allowed origins from environment
const ALLOWED_ORIGINS = [
  "https://gwei.exchange",
  "https://www.gwei.exchange",
  "https://app.gwei.exchange",
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  process.env.NODE_ENV === "development" ? "http://localhost:3000" : null,
  process.env.NODE_ENV === "development" ? "http://localhost:3001" : null,
].filter(Boolean) as string[]

function getCorsOrigin(req: NextRequest): string {
  const origin = req.headers.get("origin")
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    return origin
  }
  // Default to main domain for non-browser requests
  return "https://gwei.exchange"
}

export async function OPTIONS(req: NextRequest) {
  return NextResponse.json(
    {},
    {
      headers: {
        "Access-Control-Allow-Origin": getCorsOrigin(req),
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400", // Cache preflight for 24 hours
      },
    }
  )
}

// Note: Using Node.js runtime for consistent behavior with other API routes
