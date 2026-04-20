"use client"

import { useState, useCallback, useMemo } from "react"
import {
  createPublicClient,
  http,
  parseUnits,
  formatUnits,
  Address,
  encodeFunctionData,
  serializeTransaction,
  Hex,
} from "viem"
import { useWallets } from "@/providers/wallet-provider"
import { useTurnkey } from "@turnkey/react-wallet-kit"
import { getTurnkeyWalletClient } from "@/lib/web3"
import { FAUCET_TOKENS, MINTABLE_ERC20_ABI, FaucetToken } from "@/config/faucet"
import { networks } from "@/config/network"
import { showTransactionToast } from "@/lib/toast"

const monadClient = createPublicClient({
  chain: networks["monad-mainnet"].viemChain,
  transport: http("https://rpc.monad.xyz"),
})

const chainId = networks["monad-mainnet"].viemChain.id

export interface TokenBalance {
  symbol: string
  balance: bigint
  formatted: string
}

export interface UseFaucetResult {
  tokens: FaucetToken[]
  balances: Map<string, TokenBalance>
  isLoadingBalances: boolean
  mintingToken: string | null
  mint: (token: FaucetToken) => Promise<boolean>
  refreshBalances: () => Promise<void>
  isConnected: boolean
}

export function useFaucet(): UseFaucetResult {
  const { state } = useWallets()
  const { selectedAccount } = state
  const walletAddress = selectedAccount?.address as Address | undefined

  const { httpClient, signTransaction, wallets, session } = useTurnkey()

  const [balances, setBalances] = useState<Map<string, TokenBalance>>(new Map())
  const [isLoadingBalances, setIsLoadingBalances] = useState(false)
  const [mintingToken, setMintingToken] = useState<string | null>(null)

  const isConnected = useMemo(
    () => !!(httpClient && walletAddress && session?.organizationId),
    [httpClient, walletAddress, session?.organizationId]
  )

  const sendTransaction = useCallback(async (
    to: Address,
    data: Hex,
    value: bigint = 0n
  ): Promise<string> => {
    if (!httpClient || !walletAddress || !signTransaction) {
      throw new Error("Wallet not connected")
    }

    const walletClient = await getTurnkeyWalletClient(
      httpClient as any,
      walletAddress,
      "monad-mainnet"
    )

    if (!walletClient) {
      throw new Error("Failed to create wallet client")
    }

    const txRequest = await walletClient.prepareTransactionRequest({
      to,
      data,
      value,
    })

    const unsignedTx = serializeTransaction({
      chainId,
      gas: txRequest.gas,
      maxFeePerGas: txRequest.maxFeePerGas,
      maxPriorityFeePerGas: txRequest.maxPriorityFeePerGas,
      nonce: txRequest.nonce,
      to: txRequest.to,
      data,
      value,
    })

    const walletAccount = wallets
      .flatMap((wallet: any) => wallet.accounts)
      .find((account: any) => account.address === walletAddress)

    if (!walletAccount) {
      throw new Error("Selected account not found in wallets")
    }

    const signedTx = await signTransaction({
      unsignedTransaction: unsignedTx,
      transactionType: "TRANSACTION_TYPE_ETHEREUM",
      walletAccount,
    })

    const prefixedTx = signedTx.startsWith("0x") ? signedTx : `0x${signedTx}`

    const txHash = await monadClient.sendRawTransaction({
      serializedTransaction: prefixedTx as Hex,
    })

    await monadClient.waitForTransactionReceipt({
      hash: txHash,
      timeout: 60000,
    })

    return txHash
  }, [httpClient, walletAddress, signTransaction, wallets])

  const refreshBalances = useCallback(async () => {
    if (!walletAddress) return

    setIsLoadingBalances(true)
    try {
      const results = await Promise.all(
        FAUCET_TOKENS.map(async (token) => {
          try {
            const balance = await monadClient.readContract({
              address: token.address,
              abi: MINTABLE_ERC20_ABI,
              functionName: "balanceOf",
              args: [walletAddress],
            }) as bigint
            return {
              symbol: token.symbol,
              balance,
              formatted: formatUnits(balance, token.decimals),
            }
          } catch {
            return { symbol: token.symbol, balance: 0n, formatted: "0" }
          }
        })
      )

      const newBalances = new Map<string, TokenBalance>()
      for (const result of results) {
        newBalances.set(result.symbol, result)
      }
      setBalances(newBalances)
    } catch (error) {
      console.error("[useFaucet] Error refreshing balances:", error)
    } finally {
      setIsLoadingBalances(false)
    }
  }, [walletAddress])

  const mint = useCallback(async (token: FaucetToken): Promise<boolean> => {
    if (!isConnected || !walletAddress) return false

    setMintingToken(token.symbol)

    const toastId = showTransactionToast({
      title: `Claiming ${token.mintAmount} ${token.symbol}...`,
      description: "Waiting for confirmation",
      type: "loading",
    })

    try {
      const mintAmountWei = parseUnits(token.mintAmount, token.decimals)

      const data = encodeFunctionData({
        abi: MINTABLE_ERC20_ABI,
        functionName: "mint",
        args: [walletAddress, mintAmountWei],
      })

      const txHash = await sendTransaction(token.address, data)

      showTransactionToast({
        id: toastId,
        hash: txHash,
        title: `Claimed ${token.mintAmount} ${token.symbol}`,
        description: "Tokens added to your wallet",
        type: "success",
      })

      await refreshBalances()
      return true
    } catch (error: any) {
      console.error("[useFaucet] Mint error:", error)
      showTransactionToast({
        id: toastId,
        title: "Claim failed",
        description: error.message || "Failed to claim tokens",
        type: "error",
      })
      return false
    } finally {
      setMintingToken(null)
    }
  }, [isConnected, walletAddress, sendTransaction, refreshBalances])

  return {
    tokens: FAUCET_TOKENS,
    balances,
    isLoadingBalances,
    mintingToken,
    mint,
    refreshBalances,
    isConnected,
  }
}
