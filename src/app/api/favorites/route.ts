import { NextRequest, NextResponse } from "next/server"

// In-memory store for favorites (per user session)
// In production, this should be stored in a database
const favoritesStore = new Map<string, any[]>()

export const dynamic = 'force-dynamic'

/**
 * GET /api/favorites?userAddress=xxx
 * Get all favorites for a user
 */
export async function GET(req: NextRequest) {
  try {
    const userAddress = req.nextUrl.searchParams.get('userAddress')

    if (!userAddress) {
      return NextResponse.json(
        { success: false, error: 'userAddress is required' },
        { status: 400 }
      )
    }

    const favorites = favoritesStore.get(userAddress.toLowerCase()) || []

    return NextResponse.json({
      success: true,
      data: favorites
    })
  } catch (error) {
    console.error('[API/favorites] GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch favorites' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/favorites
 * Add a favorite
 * Body: { userAddress, type, token0?, poolAddress?, lendingAddress?, pairAddress? }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { userAddress, type, token0, poolAddress, lendingAddress, pairAddress } = body

    if (!userAddress || !type) {
      return NextResponse.json(
        { success: false, error: 'userAddress and type are required' },
        { status: 400 }
      )
    }

    const key = userAddress.toLowerCase()
    const favorites = favoritesStore.get(key) || []

    // Create new favorite entry
    const newFavorite = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      userAddress: key,
      type,
      token0: token0 || null,
      poolAddress: poolAddress || null,
      lendingAddress: lendingAddress || null,
      pairAddress: pairAddress || null,
      createdAt: new Date().toISOString()
    }

    // Check if already exists
    const exists = favorites.some(f => {
      if (type === 'spot') return f.type === type && (f.token0 === token0 || f.pairAddress === pairAddress)
      if (type === 'pool') return f.type === type && f.poolAddress === poolAddress
      if (type === 'lending') return f.type === type && f.lendingAddress === lendingAddress
      return false
    })

    if (exists) {
      return NextResponse.json({
        success: true,
        message: 'Favorite already exists',
        data: newFavorite
      })
    }

    favorites.push(newFavorite)
    favoritesStore.set(key, favorites)

    return NextResponse.json({
      success: true,
      data: newFavorite
    })
  } catch (error) {
    console.error('[API/favorites] POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to add favorite' },
      { status: 500 }
    )
  }
}
