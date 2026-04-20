import useSWR from "swr"
import type { Address } from "viem"

interface BalanceData {
  address: Address
  nativeBalance: string
  tokenBalances: Array<{
    tokenAddress: Address
    balance: string
    error: string | null
  }>
  timestamp: string
}

export function useBalances(address: Address | undefined) {
  return useSWR<BalanceData>(
    address ? `/api/blockchain/balances/${address}` : null,
    {
      refreshInterval: 15000,
      revalidateOnFocus: true,
      dedupingInterval: 5000,
    }
  )
}
