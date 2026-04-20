import { makeAutoObservable } from 'mobx'

const DEFAULT_AMOUNT = 0.5
const STORAGE_KEY = 'gwei-quickbuy-amount'

class QuickBuyStore {
  amount: number = DEFAULT_AMOUNT

  constructor() {
    makeAutoObservable(this)
    this.loadFromStorage()
  }

  private loadFromStorage() {
    if (typeof window === 'undefined') return
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = parseFloat(stored)
      if (!isNaN(parsed) && parsed > 0) {
        this.amount = parsed
      }
    }
  }

  setAmount(amount: number) {
    if (amount > 0) {
      this.amount = amount
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, amount.toString())
      }
    }
  }
}

const quickBuyStore = new QuickBuyStore()
export default quickBuyStore
