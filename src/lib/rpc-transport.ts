import { custom, type Chain, type Transport } from "viem"

/**
 * Custom transport that uses our RPC proxy
 * This ensures all blockchain calls go through our secure proxy
 */
export function createProxyTransport(network: string): Transport {
  return custom({
    async request({ method, params }: { method: string; params?: unknown[] }) {
      const response = await fetch("/api/rpc", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          network,
          method,
          params,
        }),
      })

      if (!response.ok) {
        throw new Error(`RPC request failed: ${response.statusText}`)
      }

      const data = await response.json()

      if (data.error) {
        throw new Error(data.error.message || "RPC error")
      }

      return data.result
    },
  })
}

/**
 * Create a public client configuration for a specific network
 * Usage: const client = createPublicClient(createProxyClient('sepolia'))
 */
export function createProxyClient(network: string, chain: Chain) {
  return {
    chain,
    transport: createProxyTransport(network),
  }
}
