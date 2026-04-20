/**
 * Modern MarketStore Example
 * Shows how to integrate React Query (server state) with MobX (client state)
 *
 * ARCHITECTURE:
 * - React Query: Handles ALL API data fetching, caching, background sync
 * - MobX: Handles UI state, filtering, sorting, computed values
 */

import { makeAutoObservable } from 'mobx'
import type { TokenMarketData } from '@/lib/api/types'

export type FilterType = 'all' | 'trending' | 'gainers' | 'losers' | 'new'
export type SortField = 'symbol' | 'price' | 'priceChange24h' | 'volume24h' | 'volumeChange24h' | 'marketCap' | 'liquidity' | 'swaps'
export type SortOrder = 'asc' | 'desc'

/**
 * MarketStore - Pure Client State Management
 *
 * ❌ DON'T store API data here
 * ✅ DO store UI state and computed transformations
 */
export class ModernMarketStore {
  // ============================================================================
  // Client State (MobX)
  // ============================================================================

  // Filters & Sorting (UI state)
  selectedFilter: FilterType = 'all'
  sortField: SortField = 'volume24h'
  sortOrder: SortOrder = 'desc'
  searchQuery = ''

  // Pagination (UI state)
  currentPage = 1
  pageSize = 50

  // View preferences (UI state)
  viewMode: 'table' | 'grid' = 'table'
  showFilters = true

  // Favorites (Persisted client state)
  favorites: Set<string> = new Set()

  constructor() {
    makeAutoObservable(this)
    this.loadFavorites()
  }

  // ============================================================================
  // Actions (State Mutations)
  // ============================================================================

  setFilter(filter: FilterType) {
    this.selectedFilter = filter
    this.currentPage = 1 // Reset pagination
  }

  setSorting(field: SortField, order?: SortOrder) {
    this.sortField = field
    this.sortOrder = order || (this.sortOrder === 'asc' ? 'desc' : 'asc')
  }

  setSearch(query: string) {
    this.searchQuery = query
    this.currentPage = 1
  }

  setPage(page: number) {
    this.currentPage = page
  }

  setViewMode(mode: 'table' | 'grid') {
    this.viewMode = mode
  }

  toggleFilters() {
    this.showFilters = !this.showFilters
  }

  toggleFavorite(symbol: string) {
    if (this.favorites.has(symbol)) {
      this.favorites.delete(symbol)
    } else {
      this.favorites.add(symbol)
    }
    this.saveFavorites()
  }

  isFavorite(symbol: string): boolean {
    return this.favorites.has(symbol)
  }

  // ============================================================================
  // Computed Values (Derived State)
  // ============================================================================

  /**
   * Filter and sort data from React Query
   * This is a pure transformation - no data fetching!
   */
  processData(data: TokenMarketData[] | undefined): TokenMarketData[] {
    if (!data) return []

    let result = [...data]

    // Apply search filter
    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase()
      result = result.filter(
        (token) =>
          token.symbol.toLowerCase().includes(query) ||
          token.name.toLowerCase().includes(query)
      )
    }

    // Apply category filter
    result = this.applyFilter(result, this.selectedFilter)

    // Apply sorting
    result = this.applySorting(result, this.sortField, this.sortOrder)

    return result
  }

  /**
   * Get paginated data
   */
  getPaginatedData(data: TokenMarketData[]): TokenMarketData[] {
    const start = (this.currentPage - 1) * this.pageSize
    const end = start + this.pageSize
    return data.slice(start, end)
  }

  /**
   * Get total pages
   */
  getTotalPages(data: TokenMarketData[]): number {
    return Math.ceil(data.length / this.pageSize)
  }

  /**
   * Get favorite tokens from data
   */
  getFavorites(data: TokenMarketData[] | undefined): TokenMarketData[] {
    if (!data) return []
    return data.filter((token) => this.favorites.has(token.symbol))
  }

  /**
   * Get data statistics
   */
  getStats(data: TokenMarketData[] | undefined) {
    if (!data || data.length === 0) {
      return {
        total: 0,
        gainers: 0,
        losers: 0,
        avgChange: 0,
        totalVolume: 0,
      }
    }

    const gainers = data.filter((t) => t.priceChange24h > 0).length
    const losers = data.filter((t) => t.priceChange24h < 0).length
    const avgChange =
      data.reduce((sum, t) => sum + t.priceChange24h, 0) / data.length
    const totalVolume = data.reduce((sum, t) => sum + t.volume24h, 0)

    return {
      total: data.length,
      gainers,
      losers,
      avgChange,
      totalVolume,
    }
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  private applyFilter(data: TokenMarketData[], filter: FilterType): TokenMarketData[] {
    switch (filter) {
      case 'trending':
        return data.filter((t) => t.volumeChange24h > 50)
      case 'gainers':
        return data.filter((t) => t.priceChange24h > 0).slice(0, 20)
      case 'losers':
        return data.filter((t) => t.priceChange24h < 0).slice(0, 20)
      case 'new':
        // You would need additional metadata from API
        return data
      default:
        return data
    }
  }

  private applySorting(
    data: TokenMarketData[],
    field: SortField,
    order: SortOrder
  ): TokenMarketData[] {
    const sorted = [...data].sort((a, b) => {
      const aVal = a[field] ?? 0
      const bVal = b[field] ?? 0

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal)
      }

      return (aVal as number) - (bVal as number)
    })

    return order === 'desc' ? sorted.reverse() : sorted
  }

  private loadFavorites() {
    if (typeof window === 'undefined') return

    try {
      const saved = localStorage.getItem('market_favorites')
      if (saved) {
        this.favorites = new Set(JSON.parse(saved))
      }
    } catch (error) {
      console.error('Failed to load favorites:', error)
    }
  }

  private saveFavorites() {
    if (typeof window === 'undefined') return

    try {
      localStorage.setItem('market_favorites', JSON.stringify([...this.favorites]))
    } catch (error) {
      console.error('Failed to save favorites:', error)
    }
  }

  // ============================================================================
  // Reset
  // ============================================================================

  reset() {
    this.selectedFilter = 'all'
    this.sortField = 'volume24h'
    this.sortOrder = 'desc'
    this.searchQuery = ''
    this.currentPage = 1
  }
}

// Singleton instance
export const modernMarketStore = new ModernMarketStore()
