import useSWR from "swr"
import type { Address } from "viem"

interface PortfolioAsset {
  symbol: string
  balance: string
  value: number
  change24h: number
}

interface PortfolioData {
  totalValue: number
  totalChange24h: number
  assets: PortfolioAsset[]
}

export function usePortfolio(address: Address | undefined, network: string = "monad") {
  return useSWR<PortfolioData>(
    address ? `/api/portfolio/${address}?network=${network}` : null,
    {
      refreshInterval: 30000, // Refresh every 30 seconds
      revalidateOnFocus: true,
      dedupingInterval: 10000, // Dedupe requests within 10 seconds
    }
  )
}
