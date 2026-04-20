import { useMemo } from "react"
import { observer } from "mobx-react-lite"
import settingsStore, { TradingPreset, FeeSettings } from "@/stores/settingsStore"

export interface TradingConfig {
  currentPreset: TradingPreset | undefined
  allPresets: TradingPreset[]
  feeSettings: FeeSettings
  setCurrentPreset: (presetId: string) => void
  updatePreset: (presetId: string, updates: Partial<TradingPreset>) => void
}

export const useTradingPresets = (): TradingConfig => {
  return useMemo(() => ({
    currentPreset: settingsStore.getCurrentPreset(),
    allPresets: settingsStore.presets,
    feeSettings: settingsStore.feeSettings,
    setCurrentPreset: settingsStore.setCurrentPreset.bind(settingsStore),
    updatePreset: settingsStore.updatePreset.bind(settingsStore),
  }), [
    settingsStore.currentPreset,
    settingsStore.feeSettings,
    settingsStore.presets,
  ])
}

// Observer wrapper for components that use this hook
export const withTradingPresets = <T extends object>(Component: React.FunctionComponent<T>) => {
  return observer(Component)
}