import { useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useStore } from "@/stores/storeProvider"

export const useSyncSelectedCoin = () => {
  const { selectedCoinStore } = useStore()
  const searchParams = useSearchParams()
  const symbol = searchParams.get("symbol")

  useEffect(() => {
    // Get symbol from URL path
    const pathParts = window.location.pathname.split('/')
    const symbolFromPath = pathParts[pathParts.length - 1]
    
    if (symbolFromPath && symbolFromPath !== 'detail') {
      selectedCoinStore.syncWithUrl(symbolFromPath)
    } else if (symbol) {
      // Fallback to query param if no symbol in path
      selectedCoinStore.syncWithUrl(symbol)
    } else {
      selectedCoinStore.setSelectedCoin(null)
    }
  }, [symbol])

  return selectedCoinStore.selectedCoin
}
