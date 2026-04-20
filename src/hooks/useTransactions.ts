import useSWR from "swr"
import type { Address } from "viem"

interface Transaction {
  hash: string
  blockNumber: number
  from: string
  to: string
  value: string
  status: "sent" | "received"
  timestamp: string
}

interface TransactionData {
  transactions: Transaction[]
}

export function useTransactions(address: Address | undefined, network: string = "monad") {
  return useSWR<TransactionData>(
    address ? `/api/transactions/${address}?network=${network}` : null,
    {
      refreshInterval: 30000, // Refresh every 30 seconds
      revalidateOnFocus: true,
      dedupingInterval: 10000, // Dedupe requests within 10 seconds
    }
  )
}
