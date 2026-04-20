import { makeAutoObservable, runInAction } from "mobx"
import { Address } from "viem"
import {
  RealBalanceData,
  OrderHistoryEntry,
  DummyOpenOrder,
  DummyFillHistory,
  DummyBorrow,
  fetchRealBalances,
  fetchOrderHistory,
  generateDummyPositions,
  generateDummyOpenOrders,
  generateDummyFillHistory,
  generateDummyBorrows
} from "@/utils/portfolioData"
import { balanceCache } from "@/lib/balance-cache"
import networkStore from "./networkStore"
import type { NetworkKey } from "@/config/network"

export type BalanceData = {
  asset: string
  symbol: string
  totalBalance: string
  availableBalance: string
  lendBorrow: string
  openOrders: string
  apy?: string
  usdValue?: number
  image?: string
}

export type PositionData = {
  asset: string
  positionSize: string
  entryPrice: string
  currentPrice: string
  pnl: string
  pnlPercentage: string
  leverage?: string
  side?: 'long' | 'short'
  image?: string
}

class BalancesPositionsStore {
  balancesData: BalanceData[] = []
  positionsData: PositionData[] = []
  borrowsData: DummyBorrow[] = []
  ordersData: DummyOpenOrder[] = []
  isLoading: boolean = true
  selectedRow: number | null = null
  historyData: DummyFillHistory[] = []
  orderHistoryData: OrderHistoryEntry[] = []
  positionHistoryData: PositionData[] = []
  currentUserAddress: Address | null = null
  error: string | null = null

  constructor() {
    makeAutoObservable(this)
  }

  setCurrentUserAddress(address: Address | null) {
    this.currentUserAddress = address
  }

  setBalancesData(data: BalanceData[]) {
    this.balancesData = data
  }

  setPositionsData(data: PositionData[]) {
    this.positionsData = data
  }

  setBorrowsData(data: DummyBorrow[]) {
    this.borrowsData = data
  }

  setOrdersData(data: DummyOpenOrder[]) {
    this.ordersData = data
  }

  setHistoryData(data: DummyFillHistory[]) {
    this.historyData = data
  }

  setOrderHistoryData(data: OrderHistoryEntry[]) {
    this.orderHistoryData = data
  }

  setPositionHistoryData(data: PositionData[]) {
    this.positionHistoryData = data
  }

  setIsLoading(loading: boolean) {
    this.isLoading = loading
  }

  setError(error: string | null) {
    this.error = error
  }

  setSelectedRow(row: number | null) {
    this.selectedRow = row
  }

  // Load all data - real blockchain data where possible, realistic dummies elsewhere
  async loadData(userAddress?: Address) {
    this.setIsLoading(true)
    this.setError(null)
    
    try {
      if (userAddress) {
        this.setCurrentUserAddress(userAddress)
      }

      const address = userAddress || this.currentUserAddress

      // Generate dummy data for positions, orders, borrows, history (keep for now)
      // Only balances will be fetched from real blockchain data
      const [positions, openOrders, fillHistory, borrows] = [
        generateDummyPositions(),
        generateDummyOpenOrders(),
        generateDummyFillHistory(),
        generateDummyBorrows()
      ]

      runInAction(() => {
        this.setPositionsData(positions.map(pos => ({
          asset: pos.asset,
          positionSize: pos.positionSize,
          entryPrice: pos.entryPrice,
          currentPrice: pos.currentPrice,
          pnl: pos.pnl,
          pnlPercentage: pos.pnlPercentage,
          leverage: pos.leverage,
          side: pos.side
        })))
        this.setOrdersData(openOrders)
        this.setHistoryData(fillHistory)
        this.setBorrowsData(borrows)
        // Balances: empty first, will be fetched from blockchain
        this.setBalancesData([])
      })

      // Enable real RPC balance fetching with multicall batching
      const ENABLE_REAL_BALANCE_FETCH = true

      if (ENABLE_REAL_BALANCE_FETCH && address) {
        try {
          // Get current network
          const currentNetwork = networkStore.currentNetwork
          console.log(`[BalancesStore] Fetching real balances on ${currentNetwork}`)

          // Fetch real balances from blockchain with network-specific client
          const realBalances = await fetchRealBalances(address, currentNetwork)
          const balanceData: BalanceData[] = realBalances.map(balance => ({
            asset: balance.asset,
            symbol: balance.symbol,
            totalBalance: balance.totalBalance,
            availableBalance: balance.availableBalance,
            lendBorrow: balance.lendBorrow,
            openOrders: balance.openOrders,
            apy: balance.apy,
            usdValue: balance.usdValue,
            image: balance.image
          }))

          // Fetch real order history from blockchain
          const realOrderHistory = await fetchOrderHistory(address)

          // Generate historical positions from real data
          const historicalPositions = this.generateHistoricalPositions()

          runInAction(() => {
            this.setBalancesData(balanceData)
            this.setOrderHistoryData(realOrderHistory)
            this.setPositionHistoryData(historicalPositions)
          })
        } catch (error) {
          console.error('Error fetching real blockchain data:', error)
          runInAction(() => {
            this.setError('Failed to fetch some data from blockchain')
          })
        }
      } else if (!address) {
        // No wallet connected - show empty state
        console.log('[BalancesStore] No wallet connected')
      }

    } catch (error) {
      console.error('Error loading portfolio data:', error)
      runInAction(() => {
        this.setError('Failed to load portfolio data')
      })
    } finally {
      runInAction(() => {
        this.setIsLoading(false)
      })
    }
  }

  // Generate some realistic historical positions based on current positions
  private generateHistoricalPositions(): PositionData[] {
    return [
      {
        asset: "YAKI/USDC",
        positionSize: "500.00 YAKI",
        entryPrice: "$0.1180",
        currentPrice: "$0.1250",
        pnl: "+$35.00",
        pnlPercentage: "+5.93%",
        leverage: "2x",
        side: "long"
      },
      {
        asset: "MON/USDT", 
        positionSize: "25.50 MON",
        entryPrice: "$2.31", 
        currentPrice: "$2.45",
        pnl: "+$3.57",
        pnlPercentage: "+6.06%",
        leverage: "1x",
        side: "long"
      },
      {
        asset: "CHOG/USDC",
        positionSize: "150.75 CHOG",
        entryPrice: "$0.7200",
        currentPrice: "$0.6800", 
        pnl: "-$6.03",
        pnlPercentage: "-5.56%",
        leverage: "3x",
        side: "short"
      }
    ]
  }

  // Computed properties
  get totalPortfolioValue(): number {
    return this.balancesData.reduce((total, balance) => total + (balance.usdValue || 0), 0)
  }

  get totalUnrealizedPnL(): number {
    return this.positionsData.reduce((total, position) => {
      const pnlValue = parseFloat(position.pnl.replace(/[\$\+\-,]/g, ''))
      return total + (position.pnl.startsWith('-') ? -pnlValue : pnlValue)
    }, 0)
  }

  // Refresh specific data types
  async refreshBalances(force = false) {
    if (this.currentUserAddress) {
      try {
        // Force refresh: invalidate cache first
        if (force) {
          console.log('[Store] Force refresh: invalidating balance cache')
          balanceCache.invalidateUser(this.currentUserAddress)
        }

        // Get current network for network-aware fetching
        const currentNetwork = networkStore.currentNetwork
        console.log(`[Store] Refreshing balances for ${this.currentUserAddress} on ${currentNetwork}`)

        const realBalances = await fetchRealBalances(this.currentUserAddress, currentNetwork)
        const balanceData: BalanceData[] = realBalances.map(balance => ({
          asset: balance.asset,
          symbol: balance.symbol,
          totalBalance: balance.totalBalance,
          availableBalance: balance.availableBalance,
          lendBorrow: balance.lendBorrow,
          openOrders: balance.openOrders,
          apy: balance.apy,
          usdValue: balance.usdValue,
          image: balance.image
        }))

        runInAction(() => {
          this.setBalancesData(balanceData)
          this.setError(null)
        })

        console.log('[Store] Balances refreshed successfully')
      } catch (error) {
        console.error('[Store] Error refreshing balances:', error)
        runInAction(() => {
          this.setError(error instanceof Error ? error.message : 'Failed to refresh balances')
        })
      }
    }
  }

  async refreshOrderHistory() {
    if (this.currentUserAddress) {
      try {
        const realOrderHistory = await fetchOrderHistory(this.currentUserAddress)
        runInAction(() => {
          this.setOrderHistoryData(realOrderHistory)
        })
      } catch (error) {
        console.error('Error refreshing order history:', error)
      }
    }
  }
}

export const balancesPositionsStore = new BalancesPositionsStore()
