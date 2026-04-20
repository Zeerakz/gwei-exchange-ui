"use client"

import React, { useState, useMemo, useCallback, useRef } from 'react'
import { observer } from 'mobx-react-lite'
import { Loader2, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWallets } from '@/providers/wallet-provider'
import { useTokenBalances } from '@/hooks/api/useTokenBalances'
import { useAggregatorSwap } from '@/hooks/useAggregatorSwap'
import { notifyPromise } from '@/components/notification/notifications'
import { TokenInfo, formatTokenAmount, getTokensForNetwork } from '@/config/tokens'
import networkStore from '@/stores/networkStore'
import quickBuyStore from '@/stores/quickBuyStore'
import { marketStore } from '@/stores/marketStore'
import type { TokenMarketData } from '@/lib/api/types'
import { Address } from 'viem'
import { cn } from '@/lib/utils'

interface QuickBuyButtonProps {
  token: TokenMarketData
  onSuccess?: () => void
  compact?: boolean // For mobile view - shows only icon
}

/**
 * Fetch quote on-demand (only when user clicks Buy)
 * This prevents spamming the API with continuous polling
 */
async function fetchQuoteOnDemand(params: {
  tokenIn: string
  tokenOut: string
  tokenInSymbol: string
  tokenOutSymbol: string
  tokenInDecimals: number
  tokenOutDecimals: number
  amountIn: string
  slippageBPS: number
  network: string
}): Promise<{
  expectedAmountOut: bigint
  minAmountOut: bigint
  priceImpactBPS: number
} | null> {
  try {
    const response = await fetch('/api/swaps/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        maxPriceImpactBPS: 500,
        routingStrategy: 'BEST_PRICE',
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || errorData.error || `API error: ${response.status}`)
    }

    const data = await response.json()
    return {
      expectedAmountOut: BigInt(data.expectedAmountOut),
      minAmountOut: BigInt(data.minAmountOut),
      priceImpactBPS: data.priceImpactBPS,
    }
  } catch (error) {
    console.error('[QuickBuy] Quote fetch error:', error)
    return null
  }
}

export const QuickBuyButton: React.FC<QuickBuyButtonProps> = observer(({ token, onSuccess, compact = false }) => {
  const [isExecuting, setIsExecuting] = useState(false)
  const [isFetchingQuote, setIsFetchingQuote] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  const { state } = useWallets()
  const { selectedAccount } = state
  const walletAddress = selectedAccount?.address
  const isLoggedIn = !!walletAddress

  const currentNetwork = networkStore.currentNetwork
  const tokens = getTokensForNetwork(currentNetwork)
  const selectedAmount = quickBuyStore.amount

  // MON as pay token - get MON price from market data (WebSocket)
  const monPrice = useMemo(() => {
    const monToken = marketStore.marketData.find(
      t => t.symbol.toUpperCase() === 'MON' || t.symbol.toUpperCase() === 'WMON'
    )
    return monToken?.price || 0
  }, [marketStore.marketData])

  const payToken: TokenInfo = tokens.MON || {
    address: '0x0000000000000000000000000000000000000000' as `0x${string}`,
    symbol: 'MON',
    name: 'Monad',
    decimals: 18,
    isNative: true,
  }

  // Token to buy - use price from market data (WebSocket)
  const buyToken: TokenInfo = useMemo(() => ({
    address: token.address as `0x${string}`,
    symbol: token.symbol,
    name: token.name,
    decimals: token.decimals || 18,
    logoUrl: token.logo || undefined,
  }), [token])

  // Estimate output using market data (no API call needed!)
  // This uses prices from WebSocket subscription
  const estimatedOutput = useMemo(() => {
    if (!token.price || token.price === 0 || !monPrice) return 0
    // MON amount * MON price in USD / token price in USD = token amount
    return (selectedAmount * monPrice) / token.price
  }, [selectedAmount, monPrice, token.price])

  // Get MON balance
  const { data: balanceData } = useTokenBalances({
    address: walletAddress as Address,
    network: currentNetwork,
    enabled: !!walletAddress,
  })

  const monBalance = useMemo(() => {
    if (!balanceData?.balances) return 0
    const balance = balanceData.balances.find(
      b => b.tokenAddress.toLowerCase() === payToken.address.toLowerCase() ||
           b.tokenAddress === '0x0000000000000000000000000000000000000000'
    )
    return balance ? parseFloat(balance.formatted) : 0
  }, [balanceData, payToken.address])

  // Amount in BigInt
  const amountInBigInt = useMemo(() => {
    return BigInt(Math.floor(selectedAmount * Math.pow(10, payToken.decimals)))
  }, [selectedAmount, payToken.decimals])

  const aggregatorSwap = useAggregatorSwap()

  const hasEnoughBalance = selectedAmount <= monBalance
  // Can buy if logged in, has balance, and token has price data
  const canBuy = isLoggedIn && hasEnoughBalance && token.price > 0 && selectedAmount > 0

  // Execute buy - fetch quote on-demand then execute swap
  const handleBuy = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()

    if (!canBuy || !walletAddress || isExecuting || isFetchingQuote) return

    // Cancel any pending quote fetch
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    abortControllerRef.current = new AbortController()

    setIsFetchingQuote(true)

    try {
      // Fetch fresh quote on-demand (not continuously polled!)
      const quote = await fetchQuoteOnDemand({
        tokenIn: payToken.address,
        tokenOut: buyToken.address,
        tokenInSymbol: payToken.symbol,
        tokenOutSymbol: buyToken.symbol,
        tokenInDecimals: payToken.decimals,
        tokenOutDecimals: buyToken.decimals,
        amountIn: amountInBigInt.toString(),
        slippageBPS: 100, // 1% slippage
        network: currentNetwork,
      })

      if (!quote) {
        throw new Error('Failed to get swap quote')
      }

      setIsFetchingQuote(false)
      setIsExecuting(true)

      const expectedOutput = formatTokenAmount(quote.expectedAmountOut, buyToken.decimals, 4)

      const swapPromise = aggregatorSwap.executeSwap({
        tokenIn: payToken,
        tokenOut: buyToken,
        amountIn: amountInBigInt,
        amountOutMin: quote.minAmountOut,
      })

      notifyPromise(
        swapPromise.then((result) => {
          setIsExecuting(false)
          if (!result.success) {
            throw new Error(result.error || 'Swap failed')
          }
          onSuccess?.()
          return {
            title: `Bought ${token.symbol}!`,
            description: `${selectedAmount} MON → ${expectedOutput} ${token.symbol}`,
            txHash: result.txHash,
          }
        }).catch((err) => {
          setIsExecuting(false)
          throw err
        }),
        {
          loading: `Buying ${token.symbol}...`,
          success: (data) => data,
          error: (error: Error) => ({
            title: 'Quick Buy failed',
            description: error.message,
          }),
        }
      )
    } catch (error) {
      setIsFetchingQuote(false)
      setIsExecuting(false)
      console.error('[QuickBuy] Error:', error)
    }
  }, [canBuy, walletAddress, isExecuting, isFetchingQuote, aggregatorSwap, payToken, buyToken, amountInBigInt, selectedAmount, token.symbol, currentNetwork, onSuccess])

  const isLoading = isExecuting || isFetchingQuote

  // Don't show Buy button for MON/WMON (can't buy MON with MON)
  const tokenSymbol = token.symbol.toUpperCase()
  if (tokenSymbol === 'MON' || tokenSymbol === 'WMON') {
    return null
  }

  // Compact mode for mobile - just icon
  if (compact) {
    return (
      <Button
        size="sm"
        variant="successOutline"
        onClick={handleBuy}
        disabled={!canBuy || isLoading}
        className={cn(
          "h-6 w-6 p-0 rounded",
          isLoading && "opacity-70"
        )}
      >
        {isLoading ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <Zap className="w-3 h-3" />
        )}
      </Button>
    )
  }

  // Full mode for desktop
  return (
    <Button
      size="sm"
      variant="successOutline"
      onClick={handleBuy}
      disabled={!canBuy || isLoading}
      className={cn("px-4", isLoading && "opacity-70")}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : !isLoggedIn ? (
        'Login'
      ) : !hasEnoughBalance ? (
        'Low $'
      ) : (
        'Buy'
      )}
    </Button>
  )
})

export default QuickBuyButton
