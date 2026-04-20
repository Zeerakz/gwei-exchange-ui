"use client"

import { makeAutoObservable } from "mobx"

export type TradingMode = "lite" | "pro"

const STORAGE_KEY = "gwei_trading_mode"

class TradingModeStore {
  mode: TradingMode = "pro"
  isInitialized = false

  constructor() {
    makeAutoObservable(this)
  }

  init() {
    if (this.isInitialized) return

    // Load from localStorage
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved === "lite" || saved === "pro") {
        this.mode = saved
      }
    }
    this.isInitialized = true
  }

  setMode(mode: TradingMode) {
    this.mode = mode
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, mode)
    }
  }

  toggleMode() {
    this.setMode(this.mode === "lite" ? "pro" : "lite")
  }

  get isLiteMode() {
    return this.mode === "lite"
  }

  get isProMode() {
    return this.mode === "pro"
  }
}

const tradingModeStore = new TradingModeStore()
export default tradingModeStore
