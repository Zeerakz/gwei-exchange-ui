// StoreProvider.tsx
"use client"

import React, { createContext, ReactNode, useMemo } from "react"

import appStatusStore from "./appStatusStore"
import { depthChartStore } from "./depthChartStore"
import menuStore from "./menuStore"
import networkStore from "./networkStore"
import { marketStore } from "./marketStore"
import { lendingStore } from "./lendingStore"
import poolStore from "./poolStore"
import priceStore from "./priceStore"
import { selectedCoinStore } from "./selectedCoinStore"
import { favoritesStore } from "./favoritesStore"
import settingsStore from "./settingsStore"
import tokenStore from "./tokenStore"
import transactionStore from "./transactionStore"
import userStore from "./userStore"

// Memoized store object - stores are singletons so this never changes
const stores = {
  userStore,
  tokenStore,
  transactionStore,
  settingsStore,
  networkStore,
  appStatusStore,
  priceStore,
  menuStore,
  marketStore,
  lendingStore,
  poolStore,
  selectedCoinStore,
  favoritesStore,
  depthChartStore,
}

export const StoreContext = createContext(stores)

// Custom hook to use the store context
export const useStore = () => {
  const context = React.useContext(StoreContext)
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider')
  }
  return context
}

export const StoreProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  // Memoize the value to prevent unnecessary re-renders
  // Since stores are singletons, this value never changes
  const value = useMemo(() => stores, [])

  return (
    <StoreContext.Provider value={value}>
      {children}
    </StoreContext.Provider>
  )
}
