"use client"

import { SWRConfig } from "swr"
import { fetcher } from "@/lib/swr-fetcher"

export function SWRProvider({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig
      value={{
        fetcher,
        revalidateOnFocus: true,
        revalidateOnReconnect: true,
        shouldRetryOnError: true,
        errorRetryCount: 3,
        errorRetryInterval: 5000,
        dedupingInterval: 2000,
        focusThrottleInterval: 5000,
        onError: (error) => {
          console.error("SWR Error:", error)
          // Optional: Send to error tracking service
        },
      }}
    >
      {children}
    </SWRConfig>
  )
}
