import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// SECURITY: Allowed origins for CSRF protection
const ALLOWED_ORIGINS = new Set([
  "https://gwei.exchange",
  "https://www.gwei.exchange",
  "https://app.gwei.exchange",
  "https://gwei-exchange.vercel.app",
])

// Add localhost in development
if (process.env.NODE_ENV === "development") {
  ALLOWED_ORIGINS.add("http://localhost:3000")
  ALLOWED_ORIGINS.add("http://localhost:3001")
}

// Add Vercel preview URL if available
if (process.env.VERCEL_URL) {
  ALLOWED_ORIGINS.add(`https://${process.env.VERCEL_URL}`)
}

function isValidOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin")
  const referer = request.headers.get("referer")

  // For same-origin requests (no Origin header), allow if Referer matches or is absent
  if (!origin) {
    // Server-side requests or same-origin navigation (no Origin/Referer)
    if (!referer) return true
    try {
      const refererUrl = new URL(referer)
      return ALLOWED_ORIGINS.has(refererUrl.origin)
    } catch {
      return false
    }
  }

  return ALLOWED_ORIGINS.has(origin)
}

function validateAuthToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  const sessionCookie = request.cookies.get("__session")

  // Must have at least one auth mechanism
  if (!authHeader && !sessionCookie) {
    return false
  }

  // If Bearer token, validate format
  if (authHeader) {
    if (!authHeader.startsWith("Bearer ")) return false
    const token = authHeader.slice(7).trim()
    // Token must be at least 20 chars (Turnkey sessions are much longer)
    if (token.length < 20) return false
  }

  // If session cookie, validate it's non-empty
  if (sessionCookie && (!sessionCookie.value || sessionCookie.value.length < 10)) {
    return false
  }

  return true
}

export default async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const method = request.method

  // SECURITY: CSRF protection for state-changing requests on all API routes
  if (["POST", "PUT", "DELETE", "PATCH"].includes(method) && pathname.startsWith("/api/")) {
    if (!isValidOrigin(request)) {
      return NextResponse.json(
        { error: "Forbidden - Invalid origin" },
        { status: 403 }
      )
    }
  }

  // Protect Turnkey signing endpoint - requires valid auth token
  if (pathname.startsWith("/api/turnkey-sign")) {
    if (!validateAuthToken(request)) {
      return NextResponse.json(
        {
          error: "Unauthorized - Valid authentication required",
          message: "You must be logged in to sign transactions",
        },
        { status: 401 }
      )
    }
  }

  return NextResponse.next()
}

// Configure which routes to run middleware on
export const config = {
  matcher: [
    // Protect Turnkey signing endpoint
    "/api/turnkey-sign/:path*",
    // Protect RPC proxy
    "/api/rpc/:path*",
    // Protect transaction/balance endpoints
    "/api/transactions/:path*",
    "/api/balances/:path*",
    "/api/blockchain/:path*",
    // Protect user data endpoints
    "/api/favorites/:path*",
    "/api/faucet/:path*",
    "/api/web-push/:path*",
  ],
}
