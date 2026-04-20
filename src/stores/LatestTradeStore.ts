import { makeAutoObservable, runInAction } from "mobx"
import type { Trade, DepthDataPoint, DepthChartData } from "@/types"

export type QuoteCurrency = 'MON' | 'USD'

export class LatestTradeStore {
  trades: Trade[] = []
  initialLoading = true
  lastUpdated: Date | null = null
  error: string | null = null
  private refreshInterval: NodeJS.Timeout | null = null
  depthData: DepthChartData = {
    buy: [],
    sell: []
  }
  orderBookSource: 'kuru' | 'generated' | 'none' = 'none'
  currentSymbol: string = 'MON'
  currentPrice: number = 0
  monUsdPrice: number = 0.018 // MON/USD price for orderbook conversion
  quoteCurrency: QuoteCurrency = 'MON' // Shared quote currency for orderbook and chart
  stats = {
    priceChange24h: 0,
    volume24h: 0,
    high24h: 0,
    low24h: 0
  }

  constructor() {
    makeAutoObservable(this)
  }

  setSymbol(symbol: string) {
    if (this.currentSymbol !== symbol) {
      this.currentSymbol = symbol
      this.initialLoading = true
      this.fetchTrades(symbol)
    }
  }

  // Action to sync data from React Query (used by SpotDataWrapper)
  syncSpotData(data: {
    trades: Trade[]
    currentPrice: number
    monUsdPrice?: number
    stats: {
      priceChange24h: number
      volume24h: number
      high24h: number
      low24h: number
    }
    orderBook: DepthChartData
    orderBookSource?: 'kuru' | 'generated'
    symbol: string
  }) {
    this.trades = data.trades
    this.currentPrice = data.currentPrice
    this.monUsdPrice = data.monUsdPrice || 0.018
    this.stats = data.stats
    this.depthData = data.orderBook
    this.orderBookSource = data.orderBookSource || 'generated'
    this.currentSymbol = data.symbol
    this.lastUpdated = new Date()
    this.initialLoading = false
    this.error = null
  }

  // Action to set loading state
  setLoading(loading: boolean) {
    this.initialLoading = loading
  }

  // Action to set error state
  setError(error: string | null) {
    this.error = error
    this.initialLoading = false
  }

  // Action to set quote currency (shared between orderbook and chart)
  setQuoteCurrency(currency: QuoteCurrency) {
    this.quoteCurrency = currency
  }

  async fetchTrades(symbol: string = this.currentSymbol) {
    try {
      const response = await fetch(`/api/spot?symbol=${symbol}`)
      if (!response.ok) {
        throw new Error('Network response was not ok')
      }
      
      const data = await response.json()
      
      runInAction(() => {
        this.trades = data.trades
        this.currentPrice = data.currentPrice
        this.stats = data.stats || this.stats
        this.lastUpdated = new Date()
        this.initialLoading = false
        this.error = null

        // Use the order book data directly from API
        if (data.orderBook) {
          this.depthData = {
            buy: data.orderBook.buy,
            sell: data.orderBook.sell
          }
          this.orderBookSource = data.orderBookSource || 'generated'
        } else {
          // Fallback to generating from trades
          this.updateDepthData()
          this.orderBookSource = 'generated'
        }
      })
    } catch (err: any) {
      runInAction(() => {
        this.error = 'Failed to fetch trades'
        this.initialLoading = false
      })
    }
  }

  startAutoRefresh(symbol?: string) {
    if (symbol) {
      this.setSymbol(symbol)
    } else {
      this.fetchTrades()
    }
    this.refreshInterval = setInterval(() => this.fetchTrades(), 5000)
  }

  stopAutoRefresh() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval)
      this.refreshInterval = null
    }
  }

  get buyTrades(): Trade[] {
    return this.trades
      .filter(t => t.direction === 'buy')
      .sort((a, b) => b.price - a.price) // Changed to descending order (higher prices first)
      .slice(0, 10)
  }

  get sellTrades(): Trade[] {
    return this.trades
      .filter(t => t.direction === 'sell')
      .sort((a, b) => b.price - a.price)
      .slice(0, 10)
  }

  get maxTotal(): number {
    const allOrders = [...this.sellTrades, ...this.buyTrades]
    return Math.max(...allOrders.map(order => order.price * order.volume), 0.1) // Prevent division by zero
  }

  // Update depth data based on trades
  private updateDepthData() {
    // Group trades by price and direction
    const buyMap = new Map<number, number>()
    const sellMap = new Map<number, number>()

    this.trades.forEach(trade => {
      const priceKey = Number(trade.price.toFixed(5)) // Round to 5 decimal places for grouping
      const currentVolume = trade.direction === 'buy' 
        ? buyMap.get(priceKey) || 0 
        : sellMap.get(priceKey) || 0
      
      if (trade.direction === 'buy') {
        buyMap.set(priceKey, currentVolume + trade.volume)
      } else {
        sellMap.set(priceKey, currentVolume + trade.volume)
      }
    })

    // Convert maps to arrays
    const buyData: DepthDataPoint[] = Array.from(buyMap.entries())
      .map(([price, volume]) => ({ price, volume }))
      .sort((a, b) => b.price - a.price) // Sort by price descending

    const sellData: DepthDataPoint[] = Array.from(sellMap.entries())
      .map(([price, volume]) => ({ price, volume }))
      .sort((a, b) => a.price - b.price) // Sort by price ascending

    this.depthData = {
      buy: buyData,
      sell: sellData
    }
  }

  // Get cumulative buy data for the depth chart
  get cumulativeBuyData(): { price: number; volume: number }[] {
    const sortedData = [...this.depthData.buy].sort((a, b) => b.price - a.price)
    let cumulative = 0
    
    return sortedData.map(item => {
      cumulative += item.volume
      return {
        price: item.price,
        volume: cumulative
      }
    })
  }

  // Get cumulative sell data for the depth chart
  get cumulativeSellData(): { price: number; volume: number }[] {
    const sortedData = [...this.depthData.sell].sort((a, b) => a.price - b.price)
    let cumulative = 0
    
    return sortedData.map(item => {
      cumulative += item.volume
      return {
        price: item.price,
        volume: cumulative
      }
    })
  }
}

export const latestTradeStore = new LatestTradeStore()
