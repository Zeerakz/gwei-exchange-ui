import { makeAutoObservable, runInAction } from "mobx"

/**
 * FavoritesStore - UI State Only
 *
 * NOTE: Favorites data is now managed by React Query via useFavorites hook.
 * This store only manages UI state like showFavoritesOnly filter.
 *
 * For favorites data operations, use:
 * - useFavorites() hook for data and mutations
 * - This store for UI state only
 */
export class FavoritesStore {
  // UI state: Filter to show only favorites
  showFavoritesOnly: boolean = false

  constructor() {
    makeAutoObservable(this)
  }

  // Toggle show favorites only (UI filter state)
  toggleShowFavoritesOnly() {
    runInAction(() => {
      this.showFavoritesOnly = !this.showFavoritesOnly
    })
  }

  // Set show favorites only (UI filter state)
  setShowFavoritesOnly(show: boolean) {
    runInAction(() => {
      this.showFavoritesOnly = show
    })
  }

  // Backward compatibility: Read from localStorage
  // NOTE: Components should use useFavorites() hook instead
  isFavorite(coinId: string): boolean {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('coinFavorites')
        if (stored) {
          const favorites = JSON.parse(stored) as string[]
          return favorites.includes(coinId)
        }
      } catch (e) {
        console.error('Failed to check favorite:', e)
      }
    }
    return false
  }
}

export const favoritesStore = new FavoritesStore()