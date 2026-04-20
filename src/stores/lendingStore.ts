import { configure, makeAutoObservable, runInAction, action, computed } from "mobx"
import { enableStaticRendering } from "mobx-react-lite"

// Disable MobX reactions on the server
enableStaticRendering(typeof window === "undefined")
configure({ enforceActions: "observed" })

import { LendingMarketData } from "@/types/lending"

// Filter types for lending-specific filters
export type LendingFilterType = "all" | "stable" | "volatile" | "high-apy" | "low-risk"
export type UtilizationFilter = "all" | "low" | "medium" | "high" | "critical"
export type APYFilter = "all" | "< 2%" | "2%-4%" | "4%-8%" | "> 8%"
export type CollateralFilter = "all" | "< 50%" | "50%-70%" | "> 70%"
export type AvailableFilter = "all" | "< $1M" | "$1M-$10M" | "$10M-$100M" | "> $100M"

class LendingStore {
  lendingData: LendingMarketData[] = []
  isLoading: boolean = false
  error: string | null = null
  lastUpdated: Date | null = null
  private updateInterval: NodeJS.Timeout | null = null

  // Filter states
  filter: LendingFilterType = "all"
  searchQuery: string = ""
  columnFilters = {
    utilization: "all" as UtilizationFilter,
    supplyAPY: "all" as APYFilter,
    borrowAPY: "all" as APYFilter,
    collateralFactor: "all" as CollateralFilter,
    available: "all" as AvailableFilter,
  }

  constructor() {
    makeAutoObservable(this)
  }

  // Set initial lending data
  setLendingData(data: LendingMarketData[]) {
    runInAction(() => {
      this.lendingData = data
      this.lastUpdated = new Date()
      this.error = null
    })
  }

  // Update single lending item
  updateSingleItem(name: string, updates: Partial<LendingMarketData>) {
    runInAction(() => {
      const idx = this.lendingData.findIndex((item) => item.name === name)
      if (idx !== -1) {
        this.lendingData[idx] = { ...this.lendingData[idx], ...updates }
        this.lastUpdated = new Date()
      }
    })
  }

  // Merge partial WebSocket data into existing store data
  // Only updates fields present in the incoming data, preserves everything else
  mergeWebSocketData(partialItems: Partial<LendingMarketData>[]) {
    runInAction(() => {
      if (this.lendingData.length === 0) {
        // No existing data to merge into - skip partial updates
        return
      }

      for (const incoming of partialItems) {
        if (!incoming.address) continue
        const idx = this.lendingData.findIndex(
          (item) => item.address.toLowerCase() === incoming.address!.toLowerCase()
        )
        if (idx !== -1) {
          this.lendingData[idx] = { ...this.lendingData[idx], ...incoming }
        }
      }
      this.lastUpdated = new Date()
    })
  }

  // Set loading state
  setLoading(loading: boolean) {
    this.isLoading = loading
  }

  // Set error state
  setError(error: string | null) {
    this.error = error
  }

  // Set main filter
  setFilter(filter: LendingFilterType) {
    this.filter = filter
  }

  // Set search query
  setSearchQuery(query: string) {
    this.searchQuery = query
  }

  // Set column filter
  setColumnFilter(column: keyof typeof this.columnFilters, value: string) {
    runInAction(() => {
      this.columnFilters[column] = value as any
    })
  }

  // Reset all filters
  resetFilters() {
    runInAction(() => {
      this.filter = "all"
      this.searchQuery = ""
      this.columnFilters = {
        utilization: "all",
        supplyAPY: "all",
        borrowAPY: "all",
        collateralFactor: "all",
        available: "all",
      }
    })
  }

  // Fetch lending data from API
  async fetchLendingData() {
    try {
      this.setLoading(true)
      this.setError(null)

      const response = await fetch('/api/lending')
      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.statusText}`)
      }

      const data: LendingMarketData[] = await response.json()

      // Don't replace good data with empty/error responses
      if (!Array.isArray(data) || data.length === 0) {
        if (this.lendingData.length > 0) {
          // Keep existing data, just log the issue
          console.warn('[lendingStore] API returned empty data, keeping existing')
          return
        }
      }

      // Don't replace real data with fallback $0 data
      const isFallbackData = data.length > 0 && data.every(
        item => item.totalSupply === "$0.00" && item.totalBorrow === "$0.00"
      )
      if (isFallbackData && this.lendingData.length > 0) {
        const hasRealData = this.lendingData.some(
          item => item.totalSupply !== "$0.00" || item.totalBorrow !== "$0.00"
        )
        if (hasRealData) {
          console.warn('[lendingStore] API returned fallback data, keeping existing real data')
          return
        }
      }

      this.setLendingData(data)
    } catch (error) {
      this.setError(error instanceof Error ? error.message : 'Unknown error')
      console.error('Error fetching lending data:', error)
    } finally {
      this.setLoading(false)
    }
  }

  // Start auto-update interval
  startAutoUpdate() {

    // prevent double call
    if (this.updateInterval) { return; }
    this.stopAutoUpdate() // Clear any existing interval

    // Initial fetch
    this.fetchLendingData()

    // Set up interval for every 5 seconds
    this.updateInterval = setInterval(() => {
      this.fetchLendingData()
    }, 5000)
  }

  // Stop auto-update interval
  stopAutoUpdate() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval)
      this.updateInterval = null
    }
  }

  // Refresh data manually
  async refresh() {
    await this.fetchLendingData()
  }

  // Get filtered data
  get filteredData() {
    let data = this.lendingData

    // Basic filter by type
    if (this.filter !== "all") {
      data = data.filter((item) => {
        switch (this.filter) {
          case "stable":
            return ["USDT", "USDC", "DAI", "BUSD"].includes(item.symbol)
          case "volatile":
            return ["BTC", "ETH", "BNB", "SOL", "MATIC", "AVAX"].includes(item.symbol)
          case "high-apy":
            const maxAPY = Math.max(
              parseFloat(item.supplyAPY.replace('%', '')),
              parseFloat(item.borrowAPY.replace('%', ''))
            )
            return maxAPY > 5
          case "low-risk":
            const util = parseFloat(item.utilization.replace('%', ''))
            const ltv = parseFloat(item.ltv.replace('%', ''))
            return util < 50 && ltv < 70
          default:
            return true
        }
      })
    }

    // Search filter
    if (this.searchQuery.trim()) {
      data = data.filter((item) =>
        item.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        item.symbol.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        item.totalSupply.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        item.totalBorrow.toLowerCase().includes(this.searchQuery.toLowerCase())
      )
    }

    // Column filters
    data = data.filter((item) => {
      // Utilization filter
      if (this.columnFilters.utilization !== "all") {
        const util = parseFloat(item.utilization.replace('%', ''))
        switch (this.columnFilters.utilization) {
          case "low":
            if (util >= 20) return false
            break
          case "medium":
            if (util < 20 || util >= 50) return false
            break
          case "high":
            if (util < 50 || util >= 80) return false
            break
          case "critical":
            if (util < 80) return false
            break
        }
      }

      // Supply APY filter
      if (this.columnFilters.supplyAPY !== "all") {
        const apy = parseFloat(item.supplyAPY.replace('%', ''))
        switch (this.columnFilters.supplyAPY) {
          case "< 2%":
            if (apy >= 2) return false
            break
          case "2%-4%":
            if (apy < 2 || apy >= 4) return false
            break
          case "4%-8%":
            if (apy < 4 || apy >= 8) return false
            break
          case "> 8%":
            if (apy < 8) return false
            break
        }
      }

      // Borrow APY filter
      if (this.columnFilters.borrowAPY !== "all") {
        const apy = parseFloat(item.borrowAPY.replace('%', ''))
        switch (this.columnFilters.borrowAPY) {
          case "< 2%":
            if (apy >= 2) return false
            break
          case "2%-4%":
            if (apy < 2 || apy >= 4) return false
            break
          case "4%-8%":
            if (apy < 4 || apy >= 8) return false
            break
          case "> 8%":
            if (apy < 8) return false
            break
        }
      }

      // Collateral Factor filter
      if (this.columnFilters.collateralFactor !== "all") {
        const cf = parseFloat(item.collateralFactor.replace('%', ''))
        switch (this.columnFilters.collateralFactor) {
          case "< 50%":
            if (cf >= 50) return false
            break
          case "50%-70%":
            if (cf < 50 || cf >= 70) return false
            break
          case "> 70%":
            if (cf < 70) return false
            break
        }
      }

      // Available filter
      if (this.columnFilters.available !== "all") {
        const available = parseFloat(item.available.replace(/[^0-9.]/g, ''))
        switch (this.columnFilters.available) {
          case "< $1M":
            if (available >= 1) return false
            break
          case "$1M-$10M":
            if (available < 1 || available >= 10) return false
            break
          case "$10M-$100M":
            if (available < 10 || available >= 100) return false
            break
          case "> $100M":
            if (available < 100) return false
            break
        }
      }

      return true
    })

    return data
  }

  // Get filter counts
  get filterCounts() {
    return {
      all: this.lendingData.length,
      stable: this.lendingData.filter(item =>
        ["USDT", "USDC", "DAI", "BUSD"].includes(item.symbol)
      ).length,
      volatile: this.lendingData.filter(item =>
        ["BTC", "ETH", "BNB", "SOL", "MATIC", "AVAX"].includes(item.symbol)
      ).length,
      'high-apy': this.lendingData.filter(item => {
        const maxAPY = Math.max(
          parseFloat(item.supplyAPY.replace('%', '')),
          parseFloat(item.borrowAPY.replace('%', ''))
        )
        return maxAPY > 5
      }).length,
      'low-risk': this.lendingData.filter(item => {
        const util = parseFloat(item.utilization.replace('%', ''))
        const ltv = parseFloat(item.ltv.replace('%', ''))
        return util < 50 && ltv < 70
      }).length,
    }
  }

  // Get active filter count
  get activeFilterCount() {
    let count = 0
    if (this.filter !== "all") count++
    if (this.searchQuery.trim()) count++
    Object.values(this.columnFilters).forEach(filter => {
      if (filter !== "all") count++
    })
    return count
  }

  // Check if has active filters
  get hasActiveFilters() {
    return this.searchQuery.trim() !== "" ||
      this.filter !== "all" ||
      Object.values(this.columnFilters).some(filter => filter !== "all")
  }

  // Computed property for data statistics
  get dataStats() {
    const totalSupplyValue = this.lendingData.reduce((acc, item) => {
      const value = parseFloat(item.totalSupply.replace(/[^0-9.]/g, ''))
      return acc + (isNaN(value) ? 0 : value)
    }, 0)

    const totalBorrowValue = this.lendingData.reduce((acc, item) => {
      const value = parseFloat(item.totalBorrow.replace(/[^0-9.]/g, ''))
      return acc + (isNaN(value) ? 0 : value)
    }, 0)

    const avgSupplyAPY = this.lendingData.reduce((acc, item) => {
      const apy = parseFloat(item.supplyAPY.replace('%', ''))
      return acc + (isNaN(apy) ? 0 : apy)
    }, 0) / this.lendingData.length

    const avgBorrowAPY = this.lendingData.reduce((acc, item) => {
      const apy = parseFloat(item.borrowAPY.replace('%', ''))
      return acc + (isNaN(apy) ? 0 : apy)
    }, 0) / this.lendingData.length

    const avgUtilization = this.lendingData.reduce((acc, item) => {
      const util = parseFloat(item.utilization.replace('%', ''))
      return acc + (isNaN(util) ? 0 : util)
    }, 0) / this.lendingData.length

    return {
      total: this.lendingData.length,
      totalSupplyValue: totalSupplyValue.toFixed(0),
      totalBorrowValue: totalBorrowValue.toFixed(0),
      avgSupplyAPY: avgSupplyAPY.toFixed(2) + '%',
      avgBorrowAPY: avgBorrowAPY.toFixed(2) + '%',
      avgUtilization: avgUtilization.toFixed(2) + '%',
      highUtilization: this.lendingData.filter(item =>
        parseFloat(item.utilization.replace('%', '')) > 80
      ).length,
      lowRisk: this.lendingData.filter(item => {
        const util = parseFloat(item.utilization.replace('%', ''))
        const ltv = parseFloat(item.ltv.replace('%', ''))
        return util < 50 && ltv < 70
      }).length,
    }
  }

  // Cleanup method
  destroy() {
    this.stopAutoUpdate()
  }
}

export const lendingStore = new LendingStore()
