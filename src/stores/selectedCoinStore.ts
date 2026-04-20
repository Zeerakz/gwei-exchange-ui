import { makeAutoObservable, runInAction } from "mobx"
import { useSearchParams } from "next/navigation"
import type { TokenMarketData } from '@/lib/api/types'
import { getCoinIcon } from '@/utils/portfolioData'

export class SelectedCoinStore {
  selectedCoin: TokenMarketData | null = null
  isLoading: boolean = false
  error: string | null = null

  constructor() {
    makeAutoObservable(this)
  }

  // Set selected coin
  setSelectedCoin(coin: TokenMarketData | null) {
    runInAction(() => {
      this.selectedCoin = coin
      this.error = null

      // Update URL if in browser environment
      if (typeof window !== 'undefined' && coin) {
        // window.history.pushState({}, '', `/lend-market/${coin.symbol.toLowerCase()}`)
      }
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

  // Sync with URL params (symbol, address, and optional logo from API)
  syncWithUrl(symbol: string | null, address?: string | null, logo?: string | null) {
    if (!symbol) {
      this.setSelectedCoin(null)
      return
    }

    // If same symbol AND same address AND same logo (or no logo change), skip update
    if (
      this.selectedCoin?.symbol.toLowerCase() === symbol.toLowerCase() &&
      (!address || this.selectedCoin?.address?.toLowerCase() === address.toLowerCase()) &&
      (!logo || this.selectedCoin?.logo === logo)
    ) {
      return
    }

    // Create/update coin object with symbol and address
    // Logo priority: passed from API → hardcoded icon fallback
    const coin: TokenMarketData = {
      id: 0,
      symbol: symbol.toUpperCase(),
      name: symbol.charAt(0).toUpperCase() + symbol.slice(1).toLowerCase(),
      address: address || '0x0000000000000000000000000000000000000000',
      decimals: 18,
      logo: logo || getCoinIcon(symbol.toUpperCase()),
      type: 'new',
      price: 0,
      priceChange24h: 0,
      volume24h: 0,
      volumeChange24h: 0,
      marketCap: 0,
      liquidity: 0,
      swaps: 0,
      makers: 0,
      security: null,
      age: null,
    }

    this.setSelectedCoin(coin)
  }
}

export const selectedCoinStore = new SelectedCoinStore()
