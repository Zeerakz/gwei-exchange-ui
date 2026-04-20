// stores/settingsStore.ts
import { makeAutoObservable } from "mobx"

export interface TradingPreset {
  id: string
  name: string
  slippage: number
  priority: number
  bribe: number
  autoFee: boolean
  recommendedFee: number
  maxFee: number
  isDefault?: boolean
}

export interface FeeSettings {
  autoFee: boolean
  recommendedFee: number
  maxFee: number
}

class SettingsStore {
  theme: "light" | "dark" = "light"
  language: string = "en"
  swapSlippageTolerance: number = 0.01
  addLiquiditySlippageTolerance: number = 0.01

  // Trading presets (single preset for both buy and sell)
  presets: TradingPreset[] = [
    {
      id: "preset-1",
      name: "Preset 1",
      slippage: 0.5,
      priority: 1,
      bribe: 0,
      autoFee: true,
      recommendedFee: 0.001,
      maxFee: 0.01,
      isDefault: true
    },
    {
      id: "preset-2",
      name: "Preset 2",
      slippage: 1.0,
      priority: 2,
      bribe: 0.1,
      autoFee: true,
      recommendedFee: 0.002,
      maxFee: 0.015
    },
    {
      id: "preset-3",
      name: "Preset 3",
      slippage: 2.0,
      priority: 3,
      bribe: 0.2,
      autoFee: false,
      recommendedFee: 0.003,
      maxFee: 0.02
    }
  ]

  currentPreset: string = "preset-1"

  feeSettings: FeeSettings = {
    autoFee: true,
    recommendedFee: 0.001,
    maxFee: 0.01
  }

  constructor() {
    makeAutoObservable(this)
  }

  setTheme(theme: "light" | "dark") {
    this.theme = theme
  }

  setLanguage(language: string) {
    this.language = language
  }

  setSwapSlippageTolerance(tolerance: number) {
    this.swapSlippageTolerance = tolerance
  }

  setAddLiquiditySlippageTolerance(tolerance: number) {
    this.addLiquiditySlippageTolerance = tolerance
  }

  // Preset management methods
  updatePreset(presetId: string, updates: Partial<TradingPreset>) {
    const presetIndex = this.presets.findIndex(p => p.id === presetId)
    if (presetIndex !== -1) {
      Object.assign(this.presets[presetIndex], updates)
    }
  }

  setCurrentPreset(presetId: string) {
    this.currentPreset = presetId
  }

  getCurrentPreset(): TradingPreset | undefined {
    return this.presets.find(p => p.id === this.currentPreset)
  }

  updateFeeSettings(updates: Partial<FeeSettings>) {
    Object.assign(this.feeSettings, updates)
  }
}

const settingsStore = new SettingsStore()
export default settingsStore
