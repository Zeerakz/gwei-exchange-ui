"use client"

import { useState, useCallback, useMemo } from "react"
import {
  createPublicClient,
  http,
  parseUnits,
  formatUnits,
  Address,
  maxUint256,
  encodeFunctionData,
  serializeTransaction,
  Hex,
  erc20Abi,
} from "viem"
import { useWallets } from "@/providers/wallet-provider"
import { useTurnkey } from "@turnkey/react-wallet-kit"
import { getTurnkeyWalletClient } from "@/lib/web3"
import {
  LENDING_CONTRACTS,
  LENDING_RESERVES,
  POOL_ABI,
  ERC20_ABI,
  getLendingReserveByAddress,
} from "@/config/lending"
import { networks } from "@/config/network"
import { InterestRateMode, LendingTxStatus, UserLendingPosition, UserReserveBalance } from "@/types/lending"

// Create Monad mainnet client
const monadClient = createPublicClient({
  chain: networks["monad-mainnet"].viemChain,
  transport: http("https://rpc.monad.xyz"),
})

const chainId = networks["monad-mainnet"].viemChain.id

export interface UseLendingResult {
  // User position data
  userPosition: UserLendingPosition | null
  userReserveBalances: Map<string, UserReserveBalance>
  isLoadingPosition: boolean

  // Transaction status
  txStatus: LendingTxStatus

  // Actions
  supply: (assetAddress: Address, amount: string) => Promise<boolean>
  withdraw: (assetAddress: Address, amount: string) => Promise<boolean>
  borrow: (assetAddress: Address, amount: string, rateMode?: InterestRateMode) => Promise<boolean>
  repay: (assetAddress: Address, amount: string, rateMode?: InterestRateMode) => Promise<boolean>

  // Helpers
  refreshPosition: () => Promise<void>
  getTokenBalance: (assetAddress: Address) => Promise<bigint>
  getSuppliedBalance: (assetAddress: Address) => Promise<bigint>
  getBorrowedBalance: (assetAddress: Address) => Promise<bigint>
  checkAllowance: (assetAddress: Address) => Promise<bigint>
  approve: (assetAddress: Address, amount: bigint) => Promise<boolean>
  isConnected: boolean
}

export function useLending(): UseLendingResult {
  const { state } = useWallets()
  const { selectedAccount } = state
  const walletAddress = selectedAccount?.address as Address | undefined

  const { httpClient, signTransaction, wallets, session } = useTurnkey()

  const [userPosition, setUserPosition] = useState<UserLendingPosition | null>(null)
  const [userReserveBalances, setUserReserveBalances] = useState<Map<string, UserReserveBalance>>(new Map())
  const [isLoadingPosition, setIsLoadingPosition] = useState(false)
  const [txStatus, setTxStatus] = useState<LendingTxStatus>({ status: "idle" })

  // Check if connected
  const isConnected = useMemo(
    () => !!(httpClient && walletAddress && session?.organizationId),
    [httpClient, walletAddress, session?.organizationId]
  )

  // Helper to send transaction via Turnkey
  const sendTransaction = useCallback(async (
    to: Address,
    data: Hex,
    value: bigint = 0n
  ): Promise<string> => {
    if (!httpClient || !walletAddress || !signTransaction) {
      throw new Error("Wallet not connected")
    }

    // Create wallet client
    const walletClient = await getTurnkeyWalletClient(
      httpClient as any,
      walletAddress,
      "monad-mainnet"
    )

    if (!walletClient) {
      throw new Error("Failed to create wallet client")
    }

    // Prepare transaction
    const txRequest = await walletClient.prepareTransactionRequest({
      to,
      data,
      value,
    })

    // Serialize unsigned transaction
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

    // Find wallet account
    const walletAccount = wallets
      .flatMap((wallet: any) => wallet.accounts)
      .find((account: any) => account.address === walletAddress)

    if (!walletAccount) {
      throw new Error("Selected account not found in wallets")
    }

    // Sign with Turnkey
    const signedTx = await signTransaction({
      unsignedTransaction: unsignedTx,
      transactionType: "TRANSACTION_TYPE_ETHEREUM",
      walletAccount,
    })

    // Add 0x prefix if needed
    const prefixedTx = signedTx.startsWith("0x") ? signedTx : `0x${signedTx}`

    // Send raw transaction
    const txHash = await monadClient.sendRawTransaction({
      serializedTransaction: prefixedTx as Hex,
    })

    // Wait for confirmation
    await monadClient.waitForTransactionReceipt({
      hash: txHash,
      timeout: 60000,
    })

    return txHash
  }, [httpClient, walletAddress, signTransaction, wallets])

  // Refresh user position from on-chain
  const refreshPosition = useCallback(async () => {
    if (!walletAddress) return

    setIsLoadingPosition(true)
    try {
      // Get user account data
      const accountData = await monadClient.readContract({
        address: LENDING_CONTRACTS.Pool,
        abi: POOL_ABI,
        functionName: "getUserAccountData",
        args: [walletAddress],
      }) as [bigint, bigint, bigint, bigint, bigint, bigint]

      setUserPosition({
        totalCollateralBase: accountData[0],
        totalDebtBase: accountData[1],
        availableBorrowsBase: accountData[2],
        currentLiquidationThreshold: accountData[3],
        ltv: accountData[4],
        healthFactor: accountData[5],
      })

      // Get balances for each reserve
      const balances = new Map<string, UserReserveBalance>()

      for (const reserve of LENDING_RESERVES) {
        const [aTokenBalance, debtBalance] = await Promise.all([
          monadClient.readContract({
            address: reserve.aTokenAddress,
            abi: ERC20_ABI,
            functionName: "balanceOf",
            args: [walletAddress],
          }) as Promise<bigint>,
          monadClient.readContract({
            address: reserve.variableDebtTokenAddress,
            abi: ERC20_ABI,
            functionName: "balanceOf",
            args: [walletAddress],
          }) as Promise<bigint>,
        ])

        const priceUSD = Number(reserve.oraclePrice || 0n) / 1e8

        balances.set(reserve.address.toLowerCase(), {
          suppliedAmount: aTokenBalance,
          suppliedAmountFormatted: formatUnits(aTokenBalance, reserve.decimals),
          suppliedValueUSD: parseFloat(formatUnits(aTokenBalance, reserve.decimals)) * priceUSD,
          borrowedAmount: debtBalance,
          borrowedAmountFormatted: formatUnits(debtBalance, reserve.decimals),
          borrowedValueUSD: parseFloat(formatUnits(debtBalance, reserve.decimals)) * priceUSD,
        })
      }

      setUserReserveBalances(balances)
    } catch (error) {
      console.error("[useLending] Error refreshing position:", error)
    } finally {
      setIsLoadingPosition(false)
    }
  }, [walletAddress])

  // Get token balance
  const getTokenBalance = useCallback(async (assetAddress: Address): Promise<bigint> => {
    if (!walletAddress) return 0n

    try {
      const balance = await monadClient.readContract({
        address: assetAddress,
        abi: ERC20_ABI,
        functionName: "balanceOf",
        args: [walletAddress],
      }) as bigint
      return balance
    } catch (error) {
      console.error("[useLending] Error getting balance:", error)
      return 0n
    }
  }, [walletAddress])

  // Get supplied balance (aToken balance)
  const getSuppliedBalance = useCallback(async (assetAddress: Address): Promise<bigint> => {
    if (!walletAddress) return 0n

    const reserve = getLendingReserveByAddress(assetAddress)
    if (!reserve) return 0n

    try {
      const balance = await monadClient.readContract({
        address: reserve.aTokenAddress,
        abi: ERC20_ABI,
        functionName: "balanceOf",
        args: [walletAddress],
      }) as bigint
      return balance
    } catch (error) {
      console.error("[useLending] Error getting supplied balance:", error)
      return 0n
    }
  }, [walletAddress])

  // Get borrowed balance (debt token balance)
  const getBorrowedBalance = useCallback(async (assetAddress: Address): Promise<bigint> => {
    if (!walletAddress) return 0n

    const reserve = getLendingReserveByAddress(assetAddress)
    if (!reserve) return 0n

    try {
      const balance = await monadClient.readContract({
        address: reserve.variableDebtTokenAddress,
        abi: ERC20_ABI,
        functionName: "balanceOf",
        args: [walletAddress],
      }) as bigint
      return balance
    } catch (error) {
      console.error("[useLending] Error getting borrowed balance:", error)
      return 0n
    }
  }, [walletAddress])

  // Check allowance
  const checkAllowance = useCallback(async (assetAddress: Address): Promise<bigint> => {
    if (!walletAddress) return 0n

    try {
      const allowance = await monadClient.readContract({
        address: assetAddress,
        abi: ERC20_ABI,
        functionName: "allowance",
        args: [walletAddress, LENDING_CONTRACTS.Pool],
      }) as bigint
      return allowance
    } catch (error) {
      console.error("[useLending] Error checking allowance:", error)
      return 0n
    }
  }, [walletAddress])

  // Approve token spending (exact amount - no unlimited approval for security)
  const approve = useCallback(async (assetAddress: Address, amount: bigint): Promise<boolean> => {
    if (!isConnected) {
      setTxStatus({ status: "error", error: "Wallet not connected" })
      return false
    }

    setTxStatus({ status: "approving" })

    try {
      const data = encodeFunctionData({
        abi: erc20Abi,
        functionName: "approve",
        args: [LENDING_CONTRACTS.Pool, amount],
      })

      const txHash = await sendTransaction(assetAddress, data)

      setTxStatus({ status: "success", hash: txHash })
      return true
    } catch (error: unknown) {
      console.error("[useLending] Approval error:", error)
      setTxStatus({ status: "error", error: error instanceof Error ? error.message : "Approval failed" })
      return false
    }
  }, [isConnected, sendTransaction])

  // Supply assets
  const supply = useCallback(async (assetAddress: Address, amount: string): Promise<boolean> => {
    if (!isConnected || !walletAddress) {
      setTxStatus({ status: "error", error: "Wallet not connected" })
      return false
    }

    const reserve = getLendingReserveByAddress(assetAddress)
    if (!reserve) {
      setTxStatus({ status: "error", error: "Reserve not found" })
      return false
    }

    try {
      // Hard block: cannot supply a token you are currently borrowing
      const currentBorrowed = await getBorrowedBalance(assetAddress)
      if (currentBorrowed > 0n) {
        setTxStatus({
          status: "error",
          error: "Cannot supply a token you are currently borrowing. Repay your debt first.",
        })
        return false
      }

      const amountWei = parseUnits(amount, reserve.decimals)

      // Check allowance first - approve exact amount needed
      const currentAllowance = await checkAllowance(assetAddress)
      if (currentAllowance < amountWei) {
        const approved = await approve(assetAddress, amountWei)
        if (!approved) return false
      }

      setTxStatus({ status: "pending" })

      const data = encodeFunctionData({
        abi: POOL_ABI,
        functionName: "supply",
        args: [assetAddress, amountWei, walletAddress, 0],
      })

      const txHash = await sendTransaction(LENDING_CONTRACTS.Pool, data)

      setTxStatus({ status: "success", hash: txHash })
      await refreshPosition()
      return true
    } catch (error: unknown) {
      console.error("[useLending] Supply error:", error)
      setTxStatus({ status: "error", error: error instanceof Error ? error.message : "Supply failed" })
      return false
    }
  }, [isConnected, walletAddress, checkAllowance, approve, sendTransaction, refreshPosition, getBorrowedBalance])

  // Withdraw assets
  const withdraw = useCallback(async (assetAddress: Address, amount: string): Promise<boolean> => {
    if (!isConnected || !walletAddress) {
      setTxStatus({ status: "error", error: "Wallet not connected" })
      return false
    }

    const reserve = getLendingReserveByAddress(assetAddress)
    if (!reserve) {
      setTxStatus({ status: "error", error: "Reserve not found" })
      return false
    }

    try {
      const amountWei = amount === "max" ? maxUint256 : parseUnits(amount, reserve.decimals)

      setTxStatus({ status: "pending" })

      const data = encodeFunctionData({
        abi: POOL_ABI,
        functionName: "withdraw",
        args: [assetAddress, amountWei, walletAddress],
      })

      const txHash = await sendTransaction(LENDING_CONTRACTS.Pool, data)

      setTxStatus({ status: "success", hash: txHash })
      await refreshPosition()
      return true
    } catch (error: unknown) {
      console.error("[useLending] Withdraw error:", error)
      setTxStatus({ status: "error", error: error instanceof Error ? error.message : "Withdraw failed" })
      return false
    }
  }, [isConnected, walletAddress, sendTransaction, refreshPosition])

  // Borrow assets
  const borrow = useCallback(async (
    assetAddress: Address,
    amount: string,
    rateMode: InterestRateMode = InterestRateMode.VARIABLE
  ): Promise<boolean> => {
    if (!isConnected || !walletAddress) {
      setTxStatus({ status: "error", error: "Wallet not connected" })
      return false
    }

    const reserve = getLendingReserveByAddress(assetAddress)
    if (!reserve) {
      setTxStatus({ status: "error", error: "Reserve not found" })
      return false
    }

    if (!reserve.borrowingEnabled) {
      setTxStatus({ status: "error", error: "Borrowing not enabled for this asset" })
      return false
    }

    // Hard block: cannot borrow a token you are currently supplying
    try {
      const currentSupplied = await getSuppliedBalance(assetAddress)
      if (currentSupplied > 0n) {
        setTxStatus({
          status: "error",
          error: "Cannot borrow a token you are currently supplying. Withdraw your supply first.",
        })
        return false
      }
    } catch {
      // If balance check fails, allow the transaction to proceed (on-chain will validate)
    }

    try {
      const amountWei = parseUnits(amount, reserve.decimals)

      setTxStatus({ status: "pending" })

      const data = encodeFunctionData({
        abi: POOL_ABI,
        functionName: "borrow",
        args: [assetAddress, amountWei, BigInt(rateMode), 0, walletAddress],
      })

      const txHash = await sendTransaction(LENDING_CONTRACTS.Pool, data)

      setTxStatus({ status: "success", hash: txHash })
      await refreshPosition()
      return true
    } catch (error: unknown) {
      console.error("[useLending] Borrow error:", error)
      setTxStatus({ status: "error", error: error instanceof Error ? error.message : "Borrow failed" })
      return false
    }
  }, [isConnected, walletAddress, sendTransaction, refreshPosition, getSuppliedBalance])

  // Repay debt
  const repay = useCallback(async (
    assetAddress: Address,
    amount: string,
    rateMode: InterestRateMode = InterestRateMode.VARIABLE
  ): Promise<boolean> => {
    if (!isConnected || !walletAddress) {
      setTxStatus({ status: "error", error: "Wallet not connected" })
      return false
    }

    const reserve = getLendingReserveByAddress(assetAddress)
    if (!reserve) {
      setTxStatus({ status: "error", error: "Reserve not found" })
      return false
    }

    try {
      const amountWei = amount === "max" ? maxUint256 : parseUnits(amount, reserve.decimals)

      // Check allowance first - approve exact amount needed
      // For "max" repay, use maxUint256 for Aave (standard pattern) but approve a large finite amount
      const approveAmount = amount === "max" ? maxUint256 : amountWei
      const currentAllowance = await checkAllowance(assetAddress)
      if (currentAllowance < approveAmount) {
        const approved = await approve(assetAddress, approveAmount)
        if (!approved) return false
      }

      setTxStatus({ status: "pending" })

      const data = encodeFunctionData({
        abi: POOL_ABI,
        functionName: "repay",
        args: [assetAddress, amountWei, BigInt(rateMode), walletAddress],
      })

      const txHash = await sendTransaction(LENDING_CONTRACTS.Pool, data)

      setTxStatus({ status: "success", hash: txHash })
      await refreshPosition()
      return true
    } catch (error: unknown) {
      console.error("[useLending] Repay error:", error)
      setTxStatus({ status: "error", error: error instanceof Error ? error.message : "Repay failed" })
      return false
    }
  }, [isConnected, walletAddress, checkAllowance, approve, sendTransaction, refreshPosition])

  return {
    userPosition,
    userReserveBalances,
    isLoadingPosition,
    txStatus,
    supply,
    withdraw,
    borrow,
    repay,
    refreshPosition,
    getTokenBalance,
    getSuppliedBalance,
    getBorrowedBalance,
    checkAllowance,
    approve,
    isConnected,
  }
}
