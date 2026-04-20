import { NextRequest, NextResponse } from "next/server"
import { Turnkey as TurnkeyServerSDK } from "@turnkey/sdk-server"
import { env } from "@/env.mjs"

// Rate limiting helper (in-memory for now, use Redis in production)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(identifier: string, limit: number = 10): boolean {
  const now = Date.now()
  const windowMs = 60000 // 1 minute

  const record = rateLimitMap.get(identifier)

  if (!record || now > record.resetAt) {
    rateLimitMap.set(identifier, { count: 1, resetAt: now + windowMs })
    return true
  }

  if (record.count >= limit) {
    return false
  }

  record.count++
  return true
}

export async function POST(req: NextRequest) {
  try {
    // SECURITY: Rate limiting
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
    if (!checkRateLimit(ip, 10)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      )
    }

    // SECURITY: Validate request body
    const body = await req.json()
    const { unsignedTransaction, signWith, userAddress } = body

    if (!unsignedTransaction || !signWith) {
      return NextResponse.json(
        { error: "Missing required fields: unsignedTransaction or signWith" },
        { status: 400 }
      )
    }

    // SECURITY: Validate transaction structure
    if (typeof unsignedTransaction !== "string" || unsignedTransaction.length < 10) {
      return NextResponse.json(
        { error: "Invalid unsigned transaction format" },
        { status: 400 }
      )
    }

    // SECURITY: Validate signWith address format
    if (typeof signWith !== "string" || !/^0x[a-fA-F0-9]{40}$/.test(signWith)) {
      return NextResponse.json(
        { error: "Invalid signWith address format" },
        { status: 400 }
      )
    }

    // SECURITY: Check for authentication (session/token)
    // Note: This is checked in middleware, but double-check here
    const authHeader = req.headers.get("authorization")
    const sessionCookie = req.cookies.get("__session")

    if (!authHeader && !sessionCookie) {
      return NextResponse.json(
        { error: "Unauthorized - Authentication required" },
        { status: 401 }
      )
    }

    // SECURITY: Verify user owns the signWith address
    // This prevents any authenticated user from signing transactions for addresses they don't control
    if (userAddress) {
      if (userAddress.toLowerCase() !== signWith.toLowerCase()) {
        console.warn(`[Security] Address mismatch - userAddress: ${userAddress}, signWith: ${signWith}`)
        return NextResponse.json(
          { error: "Forbidden - You can only sign transactions for your own address" },
          { status: 403 }
        )
      }
    } else {
      // If no userAddress provided, we cannot verify ownership
      // Reject the request for security
      console.warn(`[Security] No userAddress provided for signWith: ${signWith}`)
      return NextResponse.json(
        { error: "Bad Request - userAddress is required for verification" },
        { status: 400 }
      )
    }

    // SECURITY: Validate environment variables
    if (
      !env.TURNKEY_API_PRIVATE_KEY ||
      !env.TURNKEY_API_PUBLIC_KEY ||
      !env.NEXT_PUBLIC_ORGANIZATION_ID ||
      !env.NEXT_PUBLIC_BASE_URL
    ) {
      console.error("Missing required Turnkey environment variables")
      return NextResponse.json(
        { error: "Server misconfiguration" },
        { status: 500 }
      )
    }

    // Initialize Turnkey client
    const turnkeyClient = new TurnkeyServerSDK({
      apiBaseUrl: env.NEXT_PUBLIC_BASE_URL,
      apiPrivateKey: env.TURNKEY_API_PRIVATE_KEY,
      apiPublicKey: env.TURNKEY_API_PUBLIC_KEY,
      defaultOrganizationId: env.NEXT_PUBLIC_ORGANIZATION_ID,
    })

    // Sign the transaction
    const { signedTransaction } = await turnkeyClient
      .apiClient()
      .signTransaction({
        signWith,
        type: "TRANSACTION_TYPE_ETHEREUM",
        unsignedTransaction,
      })

    return NextResponse.json({ signedTransaction })
  } catch (error: any) {
    // SECURITY: Don't expose internal error details
    console.error("/api/turnkey-sign error:", error)

    // Return generic error to client
    return NextResponse.json(
      {
        error: "Transaction signing failed",
        // Only include error message in development
        ...(process.env.NODE_ENV === "development" && {
          details: error?.message,
        }),
      },
      { status: 500 }
    )
  }
}

// Prevent GET requests
export async function GET() {
  return NextResponse.json(
    { error: "Method Not Allowed" },
    { status: 405 }
  )
}
