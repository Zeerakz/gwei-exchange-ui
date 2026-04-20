import { fundWallet as serverFundWallet } from "@/actions/turnkey"
import { TurnkeyBrowserClient } from "@turnkey/sdk-browser"
import { TurnkeyServerClient } from "@turnkey/sdk-server"
import { createAccount } from "@turnkey/viem"
import {
  Account,
  Address,
  createPublicClient,
  createWalletClient,
  getAddress,
  http,
  parseEther,
  PublicClient,
} from "viem"

import { env } from "@/env.mjs"
import { networks, DEFAULT_NETWORK, NetworkKey } from "@/config/network"
import type { Transaction } from "@/types/web3"
import { createProxyTransport } from "./rpc-transport"

import { showTransactionToast } from "./toast"
import { truncateAddress } from "./utils"

const networkConfig = networks[DEFAULT_NETWORK]

// Cache for public clients by network
const publicClientCache: Record<string, PublicClient> = {}

/**
 * Get public client for a specific network
 * @param network - Network key (defaults to DEFAULT_NETWORK for backward compatibility)
 */
export const getPublicClient = (network: NetworkKey = DEFAULT_NETWORK) => {
  if (!publicClientCache[network]) {
    const config = networks[network]
    publicClientCache[network] = createPublicClient({
      chain: config.chain,
      transport: createProxyTransport(network),
    })
  }
  return publicClientCache[network]
}

// Remove Alchemy SDK - use API routes instead for advanced features

// Transaction watching moved to server-side or use polling
export const watchMinedTransactions = (
  address: Address,
  callback: (tx: Transaction) => void
) => {
  // Poll for new transactions every 15 seconds
  const intervalId = setInterval(async () => {
    try {
      const txs = await getTransactions(address)
      if (txs.length > 0) {
        callback(txs[0]) // Call with latest transaction
      }
    } catch (error) {
      console.error("Error polling transactions:", error)
    }
  }, 15000)

  return () => clearInterval(intervalId)
}

// Pending transactions watching using polling (WebSocket proxy complex to implement)
export const watchPendingTransactions = (
  address: Address,
  callback: (tx: any) => void
) => {
  const publicClient = getPublicClient()

  // Poll mempool every 5 seconds
  const intervalId = setInterval(async () => {
    try {
      // Note: This is a simplified version, may need server-side implementation
      // for full mempool watching
      const pendingTxs = await getTransactions(address)
      pendingTxs.forEach(callback)
    } catch (error) {
      console.error("Error watching pending transactions:", error)
    }
  }, 5000)

  return () => clearInterval(intervalId)
}

export const fundWallet = async (address: Address) => {
  const fundingAmountText = "0.01 ETH"

  try {
    const publicClient = getPublicClient()
    const hash = await serverFundWallet(address)

    if (hash === "") {
      throw new Error("unable to drip from faucet. You may be dripped out 💧")
    }

    const toastId = showTransactionToast({
      hash,
      title: "Funding wallet...",
      description: `Sending ${fundingAmountText} to ${truncateAddress(address)}`,
      type: "loading",
    })

    const transaction = await publicClient.waitForTransactionReceipt({
      hash,
    })

    showTransactionToast({
      id: toastId,
      hash,
      title: "Funds received! 🎉",
      description: `Wallet funded with ${fundingAmountText}`,
      type: "success",
    })

    return transaction
  } catch (error: unknown) {
    console.error("Error funding wallet:", error)

    showTransactionToast({
      title: "Error funding wallet",
      description:
        "Please try again or use https://www.alchemy.com/faucets/ethereum-sepolia",
      type: "error",
    })

    throw error
  }
}

export const getBalance = async (address: Address, network: NetworkKey = DEFAULT_NETWORK) => {
  const publicClient = getPublicClient(network)
  return publicClient.getBalance({ address })
}

export const getTransactions = async (
  address: Address
): Promise<Transaction[]> => {
  try {
    // Use API route to fetch transactions (server-side Alchemy)
    const response = await fetch(`/api/transactions/${address}?network=${DEFAULT_NETWORK}`)

    if (!response.ok) {
      throw new Error("Failed to fetch transactions")
    }

    const data = await response.json()
    return data.transactions || []
  } catch (error) {
    console.error("Error fetching transactions:", error)
    return []
  }
}

/**
 * Creates and returns a wallet client for interacting with the Turnkey API using a specified account.
 *
 * @param {TurnkeyBrowserClient} turnkeyClient - The Turnkey client instance used for the API connection.
 * @param {string} signWith - The Turnkey wallet account address or private key ID used to sign transactions
 * @returns {Promise<WalletClient>} A promise that resolves to the wallet client configured for the specified account and chain.
 */
export const getTurnkeyWalletClient = async (
  turnkeyClient: TurnkeyBrowserClient | TurnkeyServerClient,
  signWith: string,
  network: NetworkKey = DEFAULT_NETWORK
) => {
  // Create a new account using the provided Turnkey client and the specified account for signing
  const turnkeyAccount = await createAccount({
    client: turnkeyClient as any,
    organizationId: env.NEXT_PUBLIC_ORGANIZATION_ID!,
    signWith,
  })

  // Get network-specific configuration
  const config = networks[network]

  // Create a wallet client using the newly created account, targeting the specified network
  const client = createWalletClient({
    account: turnkeyAccount as Account,
    chain: config.viemChain,
    transport: createProxyTransport(network),
  })

  console.log(`[WalletClient] Created for network: ${network}, chain ID: ${config.viemChain.id}`)

  return client
}
