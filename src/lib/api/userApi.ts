/**
 * User API - Favorites and Settings
 * Handles user preferences with API sync
 * Backend API: https://api.gwei.exchange
 */

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.gwei.exchange'

export interface UserSettings {
  theme: 'light' | 'dark' | 'system'
  language: string
  notifications: boolean
  defaultSlippage: number
  currency: string
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  language: 'en',
  notifications: true,
  defaultSlippage: 0.5,
  currency: 'USD'
}

/**
 * API Response types
 */
interface ApiFavorite {
  id: string
  userAddress: string
  type: 'spot' | 'pool' | 'lending'
  pairAddress?: string
  token0?: string
  token1?: string
  poolAddress?: string
  lendingAddress?: string
  metadata?: any
  notes?: string
}

/**
 * Parse coinId format: "type-symbol"
 * Examples: "spot-BTC", "pool-WMON/USDT", "lend-WMON"
 */
function parseCoinId(coinId: string): { type: 'spot' | 'pool' | 'lending'; symbol: string } {
  const [type, symbol] = coinId.split('-')
  const normalizedType = type === 'lend' ? 'lending' : type as 'spot' | 'pool' | 'lending'
  return { type: normalizedType, symbol }
}

/**
 * Format coinId from API favorite
 */
function formatCoinId(favorite: ApiFavorite): string {
  const type = favorite.type === 'lending' ? 'lend' : favorite.type
  const symbol = favorite.token0 || favorite.poolAddress || favorite.lendingAddress || ''
  return `${type}-${symbol}`
}

export const userApi = {
  /**
   * Get user favorites from API
   * Falls back to localStorage if not logged in
   * API: GET /api/favorites?userAddress=xxx
   */
  async getFavorites(userAddress?: string): Promise<string[]> {
    // If not logged in, use localStorage
    if (!userAddress) {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('coinFavorites')
        return stored ? JSON.parse(stored) : []
      }
      return []
    }

    try {
      // Fetch from real API
      const res = await fetch(`${API_BASE}/api/favorites?userAddress=${encodeURIComponent(userAddress)}`)

      if (!res.ok) {
        throw new Error(`API returned ${res.status}`)
      }

      const data = await res.json()
      // API returns { success: true, data: [...] } format
      const favorites: ApiFavorite[] = Array.isArray(data.data)
        ? data.data
        : Array.isArray(data.favorites)
          ? data.favorites
          : Array.isArray(data)
            ? data
            : []

      // Convert API format to coinId format
      const coinIds = favorites.map(formatCoinId)

      // Sync to localStorage for offline access
      if (typeof window !== 'undefined') {
        localStorage.setItem('coinFavorites', JSON.stringify(coinIds))
      }

      return coinIds
    } catch (error) {
      console.error('Failed to fetch favorites from API:', error)
      // Fallback to localStorage
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('coinFavorites')
        return stored ? JSON.parse(stored) : []
      }
      return []
    }
  },

  /**
   * Add a favorite to API
   * API: POST /api/favorites
   */
  async addFavorite(userAddress: string, coinId: string): Promise<void> {
    try {
      const { type, symbol } = parseCoinId(coinId)

      // Build request body based on type
      const body: any = {
        userAddress,
        type,
      }

      // Add appropriate address field based on type
      if (type === 'spot') {
        body.token0 = symbol
        body.pairAddress = symbol // Assuming pairAddress is the symbol
      } else if (type === 'pool') {
        body.poolAddress = symbol
      } else if (type === 'lending') {
        body.lendingAddress = symbol
      }

      const res = await fetch(`${API_BASE}/api/favorites`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body)
      })

      if (!res.ok) {
        throw new Error(`API returned ${res.status}: ${await res.text()}`)
      }

      console.log('[UserAPI] Added favorite:', coinId)
    } catch (error) {
      console.error('Failed to add favorite to API:', error)
      throw error
    }
  },

  /**
   * Remove a favorite from API
   * API: DELETE /api/favorites/{id}
   *
   * Note: We need to find the favorite ID first by checking all favorites
   */
  async removeFavorite(userAddress: string, coinId: string): Promise<void> {
    try {
      // First, get all favorites to find the ID
      const res = await fetch(`${API_BASE}/api/favorites?userAddress=${encodeURIComponent(userAddress)}`)

      if (!res.ok) {
        throw new Error(`API returned ${res.status}`)
      }

      const data = await res.json()
      // API returns { success: true, data: [...] } format
      const favorites: ApiFavorite[] = Array.isArray(data.data)
        ? data.data
        : Array.isArray(data.favorites)
          ? data.favorites
          : Array.isArray(data)
            ? data
            : []

      // Find the favorite that matches our coinId
      const favorite = favorites.find(f => formatCoinId(f) === coinId)

      if (!favorite) {
        console.warn('[UserAPI] Favorite not found in API, might already be deleted:', coinId)
        return
      }

      // Delete using the ID
      const deleteRes = await fetch(`${API_BASE}/api/favorites/${favorite.id}`, {
        method: 'DELETE'
      })

      if (!deleteRes.ok) {
        throw new Error(`API returned ${deleteRes.status}: ${await deleteRes.text()}`)
      }

      console.log('[UserAPI] Removed favorite:', coinId)
    } catch (error) {
      console.error('Failed to remove favorite from API:', error)
      throw error
    }
  },

  /**
   * Get user settings
   */
  async getSettings(userId: string): Promise<UserSettings> {
    try {
      // TODO: Replace with actual API endpoint when backend is ready
      // const res = await fetch(`${API_BASE}/user/${userId}/settings`)
      // return await res.json()

      // For now, use localStorage
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('userSettings')
        return stored ? JSON.parse(stored) : DEFAULT_SETTINGS
      }
      return DEFAULT_SETTINGS
    } catch (error) {
      console.error('Failed to fetch settings:', error)
      // Fallback to localStorage or defaults
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('userSettings')
        return stored ? JSON.parse(stored) : DEFAULT_SETTINGS
      }
      return DEFAULT_SETTINGS
    }
  },

  /**
   * Update user settings
   */
  async updateSettings(userId: string, settings: Partial<UserSettings>): Promise<void> {
    try {
      // TODO: Replace with actual API endpoint when backend is ready
      // await fetch(`${API_BASE}/user/${userId}/settings`, {
      //   method: 'PATCH',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify(settings)
      // })

      // For now, this is a no-op (localStorage is updated optimistically)
      console.log('[UserAPI] Update settings (mock):', settings)
    } catch (error) {
      console.error('Failed to update settings:', error)
      throw error
    }
  }
}
