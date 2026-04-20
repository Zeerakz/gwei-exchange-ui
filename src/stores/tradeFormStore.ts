import { makeAutoObservable } from "mobx"
import { selectedCoinStore } from "./selectedCoinStore"

class TradeFormStore {
  quantity = 0
  orderValue = 0
  price = 0
  orderType: "limit" | "market" = "market"
  postOnly = false
  ioc = false

  constructor() {
    makeAutoObservable(this)
  }

  setQuantity(q: number) {
    this.quantity = q
    this.orderValue = this.quantity * this.effectivePrice
  }

  setOrderValue(v: number) {
    this.orderValue = v
    this.quantity = this.effectivePrice ? v / this.effectivePrice : 0
  }

  setPrice(p: number) {
    this.price = p
    this.orderValue = this.quantity * this.effectivePrice
  }

  setOrderType(t: "limit" | "market") {
    this.orderType = t
    if (t === "market") {
      this.price = this.effectivePrice
      this.orderValue = this.quantity * this.effectivePrice
    }
  }

  get effectivePrice() {
    return this.orderType === "limit"
      ? this.price
      : (selectedCoinStore.selectedCoin?.price || 0)
  }

  get expectedPrice() {
    return this.effectivePrice
  }

  get priceImpact() {
    const liquidity = selectedCoinStore.selectedCoin?.liquidity || 1
    const volume = this.quantity * this.expectedPrice
    return Number(((volume / liquidity) * 100).toFixed(2))
  }

  get gasFee() {
    return Number((this.quantity * this.expectedPrice * 0.001).toFixed(6))
  }

  get total() {
    return Number((this.quantity * this.expectedPrice + this.gasFee).toFixed(6))
  }
}

export const tradeFormStore = new TradeFormStore()
