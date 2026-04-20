import { NextRequest, NextResponse } from "next/server"

// Import the same store from parent route
// Note: In production, use a proper database
// For now, we need to share state - this is a limitation of in-memory storage
// The parent route's favoritesStore won't be accessible here directly
// So we create our own reference (they won't share state in serverless)

// In-memory store (serverless functions don't share state, client uses localStorage)
const favoritesStore = new Map<string, any[]>()

export const dynamic = 'force-dynamic'

/**
 * DELETE /api/favorites/[id]
 * Remove a favorite by ID
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Favorite ID is required' },
        { status: 400 }
      )
    }

    // Since we're using in-memory store and serverless functions don't share state,
    // we'll just return success. The client uses localStorage as the source of truth anyway.
    // In production, this would delete from a database.

    // Try to find and remove from any user's favorites
    let deleted = false
    for (const [userAddress, favorites] of favoritesStore.entries()) {
      const index = favorites.findIndex(f => f.id === id)
      if (index !== -1) {
        favorites.splice(index, 1)
        favoritesStore.set(userAddress, favorites)
        deleted = true
        break
      }
    }

    return NextResponse.json({
      success: true,
      message: deleted ? 'Favorite removed' : 'Favorite not found (may already be deleted)'
    })
  } catch (error) {
    console.error('[API/favorites] DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to remove favorite' },
      { status: 500 }
    )
  }
}
