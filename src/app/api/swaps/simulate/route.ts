// app/api/swaps/simulate/route.ts - Secure proxy to backend simulation API
import { NextRequest, NextResponse } from "next/server"
import { getTokenBySymbol, getTokenByAddress } from "@/config/tokens"
import { networks, DEFAULT_NETWORK, NetworkKey } from "@/config/network"

// Disable static caching for this route
export const dynamic = 'force-dynamic'
export const revalidate = 0

// Backend API configuration (SERVER-ONLY - not exposed to client)
const BACKEND_API_URL = process.env.BACKEND_API_URL || 'https://api.gwei.exchange'
const BACKEND_API_KEY = process.env.BACKEND_API_KEY // Optional: if backend requires API key

/**
 * Resolve token symbol from address or symbol
 */
function resolveTokenSymbol(
  addressOrSymbol: string,
  symbolFallback: string | undefined,
  network: NetworkKey
): string {
  // First try to resolve by address
  if (addressOrSymbol && addressOrSymbol.startsWith('0x') && addressOrSymbol.length === 42) {
    const tokenByAddress = getTokenByAddress(addressOrSymbol, network)
    if (tokenByAddress) {
      return tokenByAddress.symbol
    }
  }

  // Fallback to symbol
  return symbolFallback || addressOrSymbol
}

export async function POST(req: NextRequest) {
  try {
    // Parse request body
    const body = await req.json()
    const {
      tokenIn,
      tokenOut,
      tokenInSymbol,
      tokenOutSymbol,
      amountIn,
      slippageBPS,
      maxPriceImpactBPS,
      routingStrategy,
      network: networkParam
    } = body

    // Validate required fields
    if (!tokenIn || !tokenOut || !amountIn) {
      return NextResponse.json(
        { error: 'Missing required fields: tokenIn, tokenOut, amountIn' },
        { status: 400 }
      )
    }

    // Determine network
    const network: NetworkKey = networkParam && networkParam in networks ? networkParam : DEFAULT_NETWORK

    // Resolve token symbols for backend API
    const resolvedInSymbol = resolveTokenSymbol(tokenIn, tokenInSymbol, network)
    const resolvedOutSymbol = resolveTokenSymbol(tokenOut, tokenOutSymbol, network)

    // Prepare request to backend API (backend expects symbols)
    const requestBody = {
      tokenIn: resolvedInSymbol,
      tokenOut: resolvedOutSymbol,
      amountIn,
      slippageBPS: slippageBPS || 50,
      maxPriceImpactBPS: maxPriceImpactBPS || 500,
      routingStrategy: routingStrategy || 'BEST_PRICE',
      network,
    }

    console.log('[Swaps Simulation API] Simulating swap:', requestBody)

    // Call backend API
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    }

    // Add API key if configured
    if (BACKEND_API_KEY) {
      headers['X-API-Key'] = BACKEND_API_KEY
    }

    const response = await fetch(`${BACKEND_API_URL}/api/v1/simulation`, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(15000), // 15 second timeout (simulation can take longer)
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('[Swaps Simulation API] Backend error:', response.status, errorText)

      return NextResponse.json(
        {
          error: 'Failed to simulate swap',
          details: errorText,
          status: response.status
        },
        { status: response.status }
      )
    }

    const data = await response.json()
    console.log('[Swaps Simulation API] Simulation completed:', data.success ? 'SUCCESS' : 'FAILED')

    return NextResponse.json(data)
  } catch (error: any) {
    console.error('[Swaps Simulation API] Error:', error)

    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return NextResponse.json(
        { error: 'Simulation timeout - backend API took too long to respond' },
        { status: 504 }
      )
    }

    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error.message || 'Unknown error'
      },
      { status: 500 }
    )
  }
}
