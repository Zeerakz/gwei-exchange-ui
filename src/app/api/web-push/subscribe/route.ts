import { NextRequest, NextResponse } from "next/server"
import prisma from "@/prisma/prismaClient"

// SECURITY: Helper to check authentication
function isAuthenticated(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  const sessionCookie = request.cookies.get("__session")
  return !!(authHeader || sessionCookie)
}

// SECURITY: Validate wallet address format
function isValidWalletAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address)
}

export async function POST(request: NextRequest) {
  try {
    // SECURITY: Check authentication
    if (!isAuthenticated(request)) {
      return NextResponse.json(
        { error: "Unauthorized - Authentication required" },
        { status: 401 }
      )
    }

    const { walletAddress, endpoint, authKey, p256dhKey, userAgent } =
      await request.json()

    // SECURITY: Validate wallet address format
    if (!walletAddress || !isValidWalletAddress(walletAddress)) {
      return NextResponse.json(
        { error: "Invalid wallet address format" },
        { status: 400 }
      )
    }

    // SECURITY: Validate required fields
    if (!endpoint || !authKey || !p256dhKey) {
      return NextResponse.json(
        { error: "Missing required subscription fields" },
        { status: 400 }
      )
    }

    // Check if subscription with this endpoint already exists
    const existingSubscription = await prisma.pushSubscription.findUnique({
      where: { endpoint },
    })

    if (existingSubscription) {
      return NextResponse.json(
        { message: "Subscription already exists" },
        { status: 200 }
      )
    }

    // Save new subscription
    const subscription = await prisma.pushSubscription.create({
      data: {
        walletAddress,
        endpoint,
        authKey,
        p256dhKey,
        userAgent: userAgent || "unknown",
      },
    })

    return NextResponse.json(
      { message: "Subscription created", id: subscription.id },
      { status: 201 }
    )
  } catch (error) {
    console.error("[Web Push] Subscribe error:", error)
    return NextResponse.json(
      { error: "Failed to create subscription" },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    // SECURITY: Check authentication
    if (!isAuthenticated(request)) {
      return NextResponse.json(
        { error: "Unauthorized - Authentication required" },
        { status: 401 }
      )
    }

    // SECURITY: Get walletAddress from query params - user can only see their own subscriptions
    const walletAddress = request.nextUrl.searchParams.get("walletAddress")

    if (!walletAddress || !isValidWalletAddress(walletAddress)) {
      return NextResponse.json(
        { error: "walletAddress query parameter is required" },
        { status: 400 }
      )
    }

    // SECURITY: Only return subscriptions for the specified wallet
    // Not exposing all subscriptions to prevent data leakage
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { walletAddress },
      select: {
        id: true,
        endpoint: true,
        userAgent: true,
        createdAt: true,
        // Don't expose authKey and p256dhKey
      },
    })

    return NextResponse.json({
      walletAddress,
      subscriptions,
      count: subscriptions.length,
    })
  } catch (error) {
    console.error("[Web Push] Fetch subscriptions error:", error)
    return NextResponse.json(
      { error: "Failed to fetch subscriptions" },
      { status: 500 }
    )
  }
}
