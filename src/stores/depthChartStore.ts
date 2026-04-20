import { makeAutoObservable, runInAction } from "mobx"
import type { DepthDataPoint, DepthChartData } from "@/types"

class DepthChartStore {
  depthData: DepthChartData = {
    buy: [
      { price: 132.79743, volume: 339 },
      { price: 132.79742, volume: 713 },
      { price: 132.79741, volume: 421 },
      { price: 132.7974, volume: 853 },
      { price: 132.79739, volume: 152 },
      { price: 132.79738, volume: 243 },
      { price: 132.79737, volume: 296 },
      { price: 132.79736, volume: 123 },
      { price: 132.79735, volume: 158 },
      { price: 132.79734, volume: 238 },
      { price: 132.79733, volume: 164 },
      { price: 132.79732, volume: 273 },
      { price: 132.79731, volume: 35 },
      { price: 132.79729, volume: 30 },
      { price: 132.79726, volume: 29 },
      { price: 132.79722, volume: 484 },
      { price: 132.79721, volume: 458 },
      { price: 132.7972, volume: 244 },
      { price: 132.79719, volume: 10 },
      { price: 132.79698, volume: 124 },
    ],
    sell: [
      { price: 132.79744, volume: 847 },
      { price: 132.79745, volume: 2412 },
      { price: 132.79746, volume: 635 },
      { price: 132.79747, volume: 323 },
      { price: 132.79748, volume: 828 },
      { price: 132.79749, volume: 322 },
      { price: 132.7975, volume: 268 },
      { price: 132.79751, volume: 92 },
      { price: 132.79752, volume: 249 },
      { price: 132.79753, volume: 189 },
      { price: 132.79754, volume: 179 },
      { price: 132.79755, volume: 122 },
      { price: 132.79756, volume: 28 },
      { price: 132.7976, volume: 114 },
      { price: 132.79764, volume: 27 },
      { price: 132.79767, volume: 10 },
      { price: 132.79772, volume: 31 },
      { price: 132.79785, volume: 484 },
      { price: 132.79786, volume: 364 },
      { price: 132.79787, volume: 244 },
    ],
  }
  isLoading: boolean = false
  error: string | null = null
  lastUpdated: Date | null = null
  private updateInterval: NodeJS.Timeout | null = null

  constructor() {
    makeAutoObservable(this)
  }

  // Set depth data
  setDepthData(data: DepthChartData) {
    runInAction(() => {
      this.depthData = data
      this.lastUpdated = new Date()
      this.error = null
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

  // Fetch depth data from API
  async fetchDepthData(symbol: string = 'BTC/USDT') {
    try {
      this.setLoading(true)
      this.setError(null)
      
      // In a real application, you would fetch from an API
      // const response = await fetch(`/api/depth/${symbol}`)
      // if (!response.ok) {
      //   throw new Error(`Failed to fetch: ${response.statusText}`)
      // }
      // const data: DepthChartData = await response.json()
      
      // For now, we'll use the static data with a slight modification to simulate a fetch
      const randomFactor = 0.9 + Math.random() * 0.2 // Random factor between 0.9 and 1.1
      
      const updatedData: DepthChartData = {
        buy: this.depthData.buy.map(item => ({
          price: item.price,
          volume: Math.round(item.volume * randomFactor)
        })),
        sell: this.depthData.sell.map(item => ({
          price: item.price,
          volume: Math.round(item.volume * randomFactor)
        }))
      }
      
      this.setDepthData(updatedData)
    } catch (error) {
      this.setError(error instanceof Error ? error.message : 'Unknown error')
      console.error('Error fetching depth data:', error)
    } finally {
      this.setLoading(false)
    }
  }

  // Start auto-update interval
  startAutoUpdate(symbol: string = 'BTC/USDT') {
    this.stopAutoUpdate() // Clear any existing interval
    
    // Initial fetch
    this.fetchDepthData(symbol)
    
    // Set up interval for every 5 seconds
    this.updateInterval = setInterval(() => {
      this.fetchDepthData(symbol)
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
  async refresh(symbol: string = 'BTC/USDT') {
    await this.fetchDepthData(symbol)
  }

  // Get the lowest buy orders (sorted by price ascending)
  get lowestBuyOrders(): DepthDataPoint[] {
    return [...this.depthData.buy]
      .sort((a, b) => a.price - b.price)
      .slice(0, 5)
  }

  // Get the highest sell orders (sorted by price descending)
  get highestSellOrders(): DepthDataPoint[] {
    return [...this.depthData.sell]
      .sort((a, b) => b.price - a.price)
      .slice(0, 5)
  }

  // Get all orders for display
  get allOrders(): DepthDataPoint[] {
    return [...this.highestSellOrders, ...this.lowestBuyOrders]
  }

  // Get maximum total value (price * volume) for scaling
  get maxTotal(): number {
    return Math.max(
      ...this.allOrders.map((order) => order.price * order.volume)
    )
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

  // Cleanup method
  destroy() {
    this.stopAutoUpdate()
  }
}

export const depthChartStore = new DepthChartStore()
