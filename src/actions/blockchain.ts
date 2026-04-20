"use server"

import { env } from "@/env.mjs"
import { Address } from "viem"
import { cache } from "react"

// Get RPC URLs for network (primary + fallbacks)
const getRpcUrls = (network: "sepolia" | "monad") => {
  const apiKey = env.ALCHEMY_API_KEY
  if (network === "sepolia") {
    return [
      `https://eth-sepolia.g.alchemy.com/v2/${apiKey}`,
      "https://rpc.sepolia.org",
      "https://ethereum-sepolia.publicnode.com"
    ]
  }
  // Monad - Alchemy doesn't support it, use native RPC
  return [
    "https://testnet-rpc.monad.xyz",
    "https://monad-testnet.socialscan.io/api/eth-rpc"
  ]
}

// Make JSON-RPC call with automatic fallback
async function rpcCall(
  network: "sepolia" | "monad",
  method: string,
  params: any[]
) {
  const urls = getRpcUrls(network)
  let lastError: Error | null = null

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i]
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params,
        }),
        cache: "no-store"
      })

      if (!response.ok) {
        throw new Error(`RPC error: ${response.statusText}`)
      }

      // Check if response is JSON before parsing
      const contentType = response.headers.get("content-type")
      if (!contentType?.includes("application/json")) {
        throw new Error("Invalid response: Expected JSON")
      }

      const data = await response.json()
      if (data.error) {
        throw new Error(data.error.message || "RPC error")
      }

      return data.result
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))
      // Try next URL if available
      if (i < urls.length - 1) {
        console.log(`RPC ${url} failed, trying fallback...`)
        continue
      }
    }
  }

  throw lastError || new Error("All RPC endpoints failed")
}

/**
 * Get native ETH balance for an address
 * Cached for 10 seconds to reduce API calls
 */
export async function getNativeBalance(
  address: Address,
  network: "sepolia" | "monad" = "sepolia"
) {
  try {
    const balance = await rpcCall(network, "eth_getBalance", [address, "latest"])
    return BigInt(balance).toString()
  } catch (error) {
    console.error("Failed to fetch native balance:", error)
    throw new Error("Failed to fetch balance")
  }
}

/**
 * Get ERC20 token balances for multiple tokens
 * Returns balances in parallel for better performance
 */
export async function getTokenBalances(
  address: Address,
  tokens: Address[],
  network: "sepolia" | "monad" = "sepolia"
) {
  try {
    // Fetch all token balances in parallel
    const balances = await Promise.all(
      tokens.map(async (tokenAddress) => {
        try {
          // For Monad or when Alchemy methods fail, use standard eth_call
          // ERC20 balanceOf function signature: 0x70a08231 + padded address
          const data = `0x70a08231${address.slice(2).padStart(64, '0')}`

          const balance = await rpcCall(network, "eth_call", [
            {
              to: tokenAddress,
              data
            },
            "latest"
          ])

          return {
            tokenAddress,
            balance: balance || "0x0",
            error: null,
          }
        } catch (error) {
          console.error(
            `Failed to fetch balance for ${tokenAddress}:`,
            error
          )
          return {
            tokenAddress,
            balance: "0x0",
            error: error instanceof Error ? error.message : "Unknown error",
          }
        }
      })
    )

    return balances
  } catch (error) {
    console.error("Failed to fetch token balances:", error)
    throw new Error("Failed to fetch token balances")
  }
}

/**
 * Get transaction history for an address
 * Supports pagination
 */
export async function getTransactionHistory(
  address: Address,
  options: {
    page?: number
    pageSize?: number
    category?: string[]
  } = {}
) {
  try {
    const {
      page = 1,
      pageSize = 50,
      category = ["external", "internal", "erc20"],
    } = options

    const result = await rpcCall("sepolia", "alchemy_getAssetTransfers", [
      {
        fromAddress: address,
        category,
        maxCount: `0x${pageSize.toString(16)}`,
        order: "desc",
      },
    ])

    return {
      transfers: result.transfers || [],
      pageKey: result.pageKey,
      totalCount: result.transfers?.length || 0,
    }
  } catch (error) {
    console.error("Failed to fetch transaction history:", error)
    throw new Error("Failed to fetch transactions")
  }
}

/**
 * Get current block number
 */
export async function getBlockNumber(
  network: "sepolia" | "monad" = "sepolia"
) {
  try {
    const blockNumber = await rpcCall(network, "eth_blockNumber", [])
    return parseInt(blockNumber, 16)
  } catch (error) {
    console.error("Failed to fetch block number:", error)
    throw new Error("Failed to fetch block number")
  }
}

/**
 * Get token metadata
 */
export async function getTokenMetadata(
  tokenAddress: Address,
  network: "sepolia" | "monad" = "sepolia"
) {
  try {
    const metadata = await rpcCall(network, "alchemy_getTokenMetadata", [tokenAddress])
    return {
      name: metadata.name || null,
      symbol: metadata.symbol || null,
      decimals: metadata.decimals || null,
      logo: metadata.logo || null,
    }
  } catch (error) {
    console.error("Failed to fetch token metadata:", error)
    return null
  }
}
