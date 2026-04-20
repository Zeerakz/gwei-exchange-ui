import { configure, makeAutoObservable, runInAction } from "mobx"
import { enableStaticRendering } from "mobx-react-lite"

// Disable MobX reactions on the server (required for Next.js SSR / production)
enableStaticRendering(typeof window === "undefined")
// Enforce actions for mutation safety
configure({ enforceActions: "observed" })

import type { TokenMarketData } from "@/lib/api/types"

// Filter and column filter types
export type MarketFilterType = "all" | "new" | "trending" | "watchlist" | "launch-pads"
export type MarketCapFilter = "All" | "< $1B" | "$1B - $10B" | "$10B - $100B" | "> $100B"
export type LiquidityFilter = "All" | "Low" | "Medium" | "High" | "Very Low"
export type SecurityFilter = "All" | "Low" | "Medium" | "High"
export type PriceChangeFilter = "All" | "Positive" | "Negative" | "> +5%" | "< -5%"

/**
 * MarketStore - Pure Client State Management
 *
 * SEPARATION OF CONCERNS:
 * - React Query: Handles API data fetching (server state)
 * - MobX: Handles UI state (filters, search, sorting) - CLIENT STATE ONLY
 *
 * This store NO LONGER fetches data from API.
 * All API calls handled by React Query hooks.
 */
class MarketStore {
  // ============================================================================
  // Data Cache (populated from React Query)
  // ============================================================================

  marketData: TokenMarketData[] = []

  // ============================================================================
  // Client State (UI Filters & Search)
  // ============================================================================

  filter: MarketFilterType = "all"
  searchQuery: string = ""
  columnFilters = {
    marketCap: "All" as MarketCapFilter,
    liquidity: "All" as LiquidityFilter,
    security: "All" as SecurityFilter,
    priceChange: "All" as PriceChangeFilter,
  }

  constructor() {
    makeAutoObservable(this)
  }

  // ============================================================================
  // Actions (State Mutations)
  // ============================================================================

  setFilter(filter: MarketFilterType) {
    runInAction(() => {
      this.filter = filter
    })
  }

  setSearchQuery(query: string) {
    runInAction(() => {
      this.searchQuery = query
    })
  }

  setColumnFilter(column: keyof typeof this.columnFilters, value: string) {
    runInAction(() => {
      this.columnFilters[column] = value as any
    })
  }

  resetFilters() {
    runInAction(() => {
      this.filter = "all"
      this.searchQuery = ""
      this.columnFilters = {
        marketCap: "All",
        liquidity: "All",
        security: "All",
        priceChange: "All",
      }
    })
  }

  setMarketData(data: TokenMarketData[]) {
    runInAction(() => {
      this.marketData = data
    })
  }

  // ============================================================================
  // Data Processing (Pure Client-side Filtering)
  // ============================================================================

  /**
   * Process data from React Query
   * Apply filters, search, and column filters
   */
  processData(tokens: TokenMarketData[]): TokenMarketData[] {
    if (!tokens || tokens.length === 0) return []

    let data = [...tokens]

    // 1. Main type filter
    if (this.filter !== "all") {
      data = data.filter(item => item.type === this.filter)
    }

    // 2. Global search
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase()
      data = data.filter(item =>
        item.name.toLowerCase().includes(q) ||
        item.symbol.toLowerCase().includes(q) ||
        (item.marketCap && item.marketCap.toString().includes(q))
      )
    }

    // 3. Column filters
    data = data.filter(item => {
      // Market Cap filter
      if (this.columnFilters.marketCap !== "All") {
        const marketCapValue = item.marketCap || 0
        const marketCapBillion = marketCapValue / 1e9

        switch (this.columnFilters.marketCap) {
          case "< $1B":
            if (marketCapBillion >= 1) return false
            break
          case "$1B - $10B":
            if (marketCapBillion < 1 || marketCapBillion > 10) return false
            break
          case "$10B - $100B":
            if (marketCapBillion < 10 || marketCapBillion > 100) return false
            break
          case "> $100B":
            if (marketCapBillion < 100) return false
            break
        }
      }

      // Liquidity filter - map from API liquidity value
      if (this.columnFilters.liquidity !== "All") {
        const liquidityValue = item.liquidity || 0
        let liquidityLevel = "Very Low"
        if (liquidityValue > 1e6) liquidityLevel = "High"
        else if (liquidityValue > 500000) liquidityLevel = "Medium"
        else if (liquidityValue > 100000) liquidityLevel = "Low"

        if (liquidityLevel !== this.columnFilters.liquidity) return false
      }

      // Security filter - map from security score
      if (this.columnFilters.security !== "All") {
        const securityScore = item.security || 0
        let securityLevel = "Low"
        if (securityScore >= 80) securityLevel = "High"
        else if (securityScore >= 60) securityLevel = "Medium"

        if (securityLevel !== this.columnFilters.security) return false
      }

      // Price change filter
      if (this.columnFilters.priceChange !== "All") {
        const priceChange = item.priceChange24h || 0

        switch (this.columnFilters.priceChange) {
          case "Positive":
            if (priceChange <= 0) return false
            break
          case "Negative":
            if (priceChange >= 0) return false
            break
          case "> +5%":
            if (priceChange <= 5) return false
            break
          case "< -5%":
            if (priceChange >= -5) return false
            break
        }
      }

      return true
    })

    return data
  }

  /**
   * Get filter counts from data
   */
  getFilterCounts(tokens: TokenMarketData[]) {
    if (!tokens || tokens.length === 0) {
      return {
        all: 0,
        new: 0,
        trending: 0,
        watchlist: 0,
        'launch-pads': 0,
      }
    }

    return {
      all: tokens.length,
      new: tokens.filter(t => t.type === "new").length,
      trending: tokens.filter(t => t.type === "trending").length,
      watchlist: tokens.filter(t => t.type === "watchlist").length,
      'launch-pads': tokens.filter(t => t.type === "launch-pads").length,
    }
  }

  /**
   * Get data statistics
   */
  getStats(tokens: TokenMarketData[]) {
    if (!tokens || tokens.length === 0) {
      return {
        total: 0,
        gainers: 0,
        losers: 0,
        avgChange: 0,
        totalVolume: 0,
      }
    }

    const gainers = tokens.filter(t => (t.priceChange24h || 0) > 0).length
    const losers = tokens.filter(t => (t.priceChange24h || 0) < 0).length
    const avgChange = tokens.reduce((sum, t) => sum + (t.priceChange24h || 0), 0) / tokens.length
    const totalVolume = tokens.reduce((sum, t) => sum + (t.volume24h || 0), 0)

    return {
      total: tokens.length,
      gainers,
      losers,
      avgChange,
      totalVolume,
    }
  }

  // ============================================================================
  // Computed Properties
  // ============================================================================

  get activeFilterCount() {
    let count = 0
    if (this.filter !== "all") count++
    if (this.searchQuery.trim()) count++
    Object.values(this.columnFilters).forEach(v => {
      if (v !== "All") count++
    })
    return count
  }

  get hasActiveFilters() {
    return this.filter !== "all" ||
           this.searchQuery.trim() !== "" ||
           Object.values(this.columnFilters).some(v => v !== "All")
  }
}

export const marketStore = new MarketStore()
