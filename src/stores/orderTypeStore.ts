"use client"

import { makeAutoObservable } from "mobx"

export type OrderType = "market" | "limit"

const STORAGE_KEY = "gwei_order_type"

class OrderTypeStore {
  orderType: OrderType = "market"
  isInitialized = false

  // For limit orders
  limitPrice: string = ""

  constructor() {
    makeAutoObservable(this)
  }

  init() {
    if (this.isInitialized) return

    // Load from localStorage
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved === "market" || saved === "limit") {
        this.orderType = saved
      }
    }
    this.isInitialized = true
  }

  setOrderType(type: OrderType) {
    this.orderType = type
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, type)
    }
  }

  setLimitPrice(price: string) {
    this.limitPrice = price
  }

  // Set limit price from orderbook click
  setLimitPriceFromOrderbook(price: number) {
    this.limitPrice = price.toString()
    // Auto-switch to limit mode when clicking orderbook
    if (this.orderType !== "limit") {
      this.setOrderType("limit")
    }
  }

  toggleOrderType() {
    this.setOrderType(this.orderType === "market" ? "limit" : "market")
  }

  get isMarketOrder() {
    return this.orderType === "market"
  }

  get isLimitOrder() {
    return this.orderType === "limit"
  }

  // Clear limit price when switching back to market
  clearLimitPrice() {
    this.limitPrice = ""
  }
}

const orderTypeStore = new OrderTypeStore()
export default orderTypeStore
