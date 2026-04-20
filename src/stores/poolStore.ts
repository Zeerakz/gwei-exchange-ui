import { makeAutoObservable } from "mobx"

// Structure of Balance data
interface Balance {
  name: string
  value: number
}

// Structure of Pool data
interface Pool {
  id?: number
  pool: string
  apr: string
  volume: string
  fees: string
  balance: Balance[]
  totalSupply?: string
  walletBalance?: string
  shareOfPool?: string
  address?: string
}

class PoolStore {
  pools: Pool[] = []

  constructor() {
    makeAutoObservable(this)
  }

  // Action to add a new pool
  addPool(pool: Pool) {
    this.pools.push(pool)
  }

  // Action to remove a pool by its name
  removePool(poolName: string) {
    this.pools = this.pools.filter((pool) => pool.pool !== poolName)
  }

  // Action to update an existing pool by its name
  updatePool(poolName: string, updatedPool: Pool) {
    const index = this.pools.findIndex((pool) => pool.pool === poolName)
    if (index > -1) {
      this.pools[index] = updatedPool
    }
  }

  // Get a pool by its name
  getPoolByName(poolName: string): Pool | undefined {
    return this.pools.find((pool) => pool.pool === poolName)
  }

  // Action to update multiple pools at once
  updatePools(pools: Pool[]) {
    this.pools = pools
  }
}

// Create a new instance of PoolStore
const poolStore = new PoolStore()
export default poolStore
