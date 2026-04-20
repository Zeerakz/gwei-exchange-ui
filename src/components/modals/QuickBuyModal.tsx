"use client"

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { observer } from 'mobx-react-lite'
import { X, ArrowDown, Loader2, AlertCircle, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import useMediaQuery from '@/hooks/useMediaQuery'
import { useWallets } from '@/providers/wallet-provider'
import { useTokenBalances } from '@/hooks/api/useTokenBalances'
import { useSwapQuote } from '@/hooks/useSwapQuote'
import { useAggregatorSwap } from '@/hooks/useAggregatorSwap'
import { notifyPromise } from '@/components/notification/notifications'
import { TokenInfo, formatTokenAmount, getTokensForNetwork } from '@/config/tokens'
import { getCoinIcon } from '@/utils/portfolioData'
import networkStore from '@/stores/networkStore'
import type { TokenMarketData } from '@/lib/api/types'
import { Address } from 'viem'

interface QuickBuyModalProps {
  isOpen: boolean
  onClose: () => void
  token: TokenMarketData | null
  onSuccess?: () => void
}

// Preset amounts in MON
const PRESET_AMOUNTS = [0.1, 0.5, 1, 5]

const QuickBuyContent: React.FC<{
  token: TokenMarketData
  onClose: () => void
  onSuccess?: () => void
}> = observer(({ token, onClose, onSuccess }) => {
  const [amount, setAmount] = useState<string>('')
  const [slippageBPS, setSlippageBPS] = useState(100) // 1% default

  const { state } = useWallets()
  const { selectedAccount } = state
  const walletAddress = selectedAccount?.address
  const isLoggedIn = !!walletAddress

  const currentNetwork = networkStore.currentNetwork
  const tokens = getTokensForNetwork(currentNetwork)

  // MON as default pay token
  const payToken: TokenInfo = tokens.MON || {
    address: '0x0000000000000000000000000000000000000000' as `0x${string}`,
    symbol: 'MON',
    name: 'Monad',
    decimals: 18,
    isNative: true,
  }

  // Create TokenInfo for the token being bought
  const buyToken: TokenInfo = useMemo(() => ({
    address: token.address as `0x${string}`,
    symbol: token.symbol,
    name: token.name,
    decimals: 18, // Default, will be overridden by API
    logoUrl: token.logo || undefined,
  }), [token])

  // Get wallet balance for MON
  const { data: balanceData, isLoading: isLoadingBalances } = useTokenBalances({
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

  // Parse amount
  const amountValue = parseFloat(amount) || 0
  const amountInBigInt = useMemo(() => {
    return BigInt(Math.floor(amountValue * Math.pow(10, payToken.decimals)))
  }, [amountValue, payToken.decimals])

  // Get swap quote
  const swapQuote = useSwapQuote({
    tokenIn: payToken,
    tokenOut: buyToken,
    amountIn: amountInBigInt,
    slippageBPS,
    maxPriceImpactBPS: 500,
    enabled: amountValue > 0 && isLoggedIn,
    refetchInterval: 10000,
  })

  // Aggregator swap hook
  const aggregatorSwap = useAggregatorSwap()

  // Computed values
  const hasEnoughBalance = amountValue <= monBalance
  const canSwap = isLoggedIn && amountValue > 0 && hasEnoughBalance && swapQuote.quote && !swapQuote.isLoading

  // Format expected output
  const expectedOutput = useMemo(() => {
    if (!swapQuote.quote) return '0'
    return formatTokenAmount(swapQuote.quote.expectedAmountOut, buyToken.decimals, 4)
  }, [swapQuote.quote, buyToken.decimals])

  // Handle preset amount click
  const handlePresetClick = (preset: number) => {
    setAmount(preset.toString())
  }

  // Handle max click
  const handleMaxClick = () => {
    // Leave some for gas
    const maxAmount = Math.max(0, monBalance - 0.01)
    setAmount(maxAmount.toFixed(4))
  }

  // Handle buy
  const handleBuy = async () => {
    if (!swapQuote.quote || !walletAddress) return

    const swapPromise = aggregatorSwap.executeSwap({
      tokenIn: payToken,
      tokenOut: buyToken,
      amountIn: amountInBigInt,
      amountOutMin: swapQuote.quote.minAmountOut,
    })

    notifyPromise(
      swapPromise.then((result) => {
        if (!result.success) {
          throw new Error(result.error || 'Swap failed')
        }
        onSuccess?.()
        onClose()
        return {
          title: 'Purchase successful!',
          description: `Bought ${expectedOutput} ${token.symbol}`,
          txHash: result.txHash,
        }
      }),
      {
        loading: `Buying ${token.symbol}...`,
        success: (data) => data,
        error: (error: Error) => ({
          title: 'Purchase failed',
          description: error.message || 'Transaction failed',
        }),
      }
    )
  }

  return (
    <div className="space-y-4 p-1">
      {/* Token Info Header */}
      <div className="flex items-center gap-3 p-3 rounded-lg bg-card3">
        <img
          src={token.logo || getCoinIcon(token.symbol)}
          alt={token.symbol}
          className="w-10 h-10 rounded-full"
          onError={(e) => {
            (e.target as HTMLImageElement).src = getCoinIcon(token.symbol)
          }}
        />
        <div className="flex-1">
          <div className="font-semibold">{token.name}</div>
          <div className="text-sm text-muted-foreground">{token.symbol}</div>
        </div>
        <div className="text-right">
          <div className="font-semibold">${token.price?.toFixed(6) || '0'}</div>
          <div className={`text-sm ${token.priceChange24h >= 0 ? 'text-green-500' : 'text-red-500'}`}>
            {token.priceChange24h >= 0 ? '+' : ''}{token.priceChange24h?.toFixed(2) || 0}%
          </div>
        </div>
      </div>

      {/* Pay Section */}
      <div className="rounded-lg bg-card3 p-3">
        <div className="flex justify-between text-sm text-muted-foreground mb-2">
          <span>You pay</span>
          <span>Balance: {monBalance.toFixed(4)} MON</span>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="flex-1 border-none bg-transparent text-xl font-semibold focus-visible:ring-0 p-0 h-auto"
          />
          <div className="flex items-center gap-1.5 rounded-full bg-card2 px-3 py-1.5">
            <img src={getCoinIcon('MON')} alt="MON" className="w-5 h-5 rounded-full" />
            <span className="font-medium">MON</span>
          </div>
        </div>

        {/* Preset Amounts */}
        <div className="flex gap-2 mt-3">
          {PRESET_AMOUNTS.map((preset) => (
            <Button
              key={preset}
              variant="outline"
              size="sm"
              onClick={() => handlePresetClick(preset)}
              className="flex-1 text-xs"
            >
              {preset} MON
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={handleMaxClick}
            className="text-xs text-primary"
          >
            MAX
          </Button>
        </div>
      </div>

      {/* Arrow */}
      <div className="flex justify-center">
        <div className="rounded-full bg-card3 p-2">
          <ArrowDown className="w-4 h-4 text-muted-foreground" />
        </div>
      </div>

      {/* Receive Section */}
      <div className="rounded-lg bg-card3 p-3">
        <div className="flex justify-between text-sm text-muted-foreground mb-2">
          <span>You receive</span>
          {swapQuote.isLoading && (
            <span className="flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              Getting quote...
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex-1 text-xl font-semibold">
            {swapQuote.isLoading ? (
              <span className="text-muted-foreground">...</span>
            ) : (
              expectedOutput
            )}
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-card2 px-3 py-1.5">
            <img
              src={token.logo || getCoinIcon(token.symbol)}
              alt={token.symbol}
              className="w-5 h-5 rounded-full"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getCoinIcon(token.symbol)
              }}
            />
            <span className="font-medium">{token.symbol}</span>
          </div>
        </div>
      </div>

      {/* Quote Info */}
      {swapQuote.quote && amountValue > 0 && (
        <div className="rounded-lg bg-card3/50 p-3 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Rate</span>
            <span>1 MON = {swapQuote.quote.price.toFixed(4)} {token.symbol}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Price Impact</span>
            <span className={swapQuote.quote.priceImpactBPS > 300 ? 'text-yellow-500' : ''}>
              {(swapQuote.quote.priceImpactBPS / 100).toFixed(2)}%
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Slippage</span>
            <span>{(slippageBPS / 100).toFixed(1)}%</span>
          </div>
          {swapQuote.quote.route.path && swapQuote.quote.route.path.length > 2 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Route</span>
              <span className="text-xs">{swapQuote.quote.route.path.join(' → ')}</span>
            </div>
          )}
        </div>
      )}

      {/* Error Messages */}
      {!hasEnoughBalance && amountValue > 0 && (
        <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>Insufficient MON balance</span>
        </div>
      )}

      {swapQuote.error && (
        <div className="flex items-center gap-2 rounded-lg bg-yellow-500/10 p-3 text-sm text-yellow-400">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{swapQuote.error.message || 'Failed to get quote'}</span>
        </div>
      )}

      {/* Buy Button */}
      <Button
        onClick={handleBuy}
        disabled={!canSwap || aggregatorSwap.isLoading}
        className="w-full bg-green-500 hover:bg-green-600 text-white h-12 text-lg font-semibold"
      >
        {aggregatorSwap.isLoading ? (
          <>
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            Processing...
          </>
        ) : !isLoggedIn ? (
          'Connect Wallet'
        ) : amountValue === 0 ? (
          'Enter Amount'
        ) : !hasEnoughBalance ? (
          'Insufficient Balance'
        ) : swapQuote.isLoading ? (
          'Getting Quote...'
        ) : !swapQuote.quote ? (
          'No Route Found'
        ) : (
          <>
            <Zap className="w-5 h-5 mr-2" />
            Buy {token.symbol}
          </>
        )}
      </Button>

      {/* Powered by notice */}
      <div className="text-center text-xs text-muted-foreground">
        Powered by Gwei Exchange Aggregator
      </div>
    </div>
  )
})

export const QuickBuyModal: React.FC<QuickBuyModalProps> = ({
  isOpen,
  onClose,
  token,
  onSuccess,
}) => {
  const isMobile = useMediaQuery('(max-width: 768px)')

  if (!token) return null

  const title = `Quick Buy ${token.symbol}`

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-green-500" />
              {title}
            </DrawerTitle>
          </DrawerHeader>
          <div className="px-4 pb-6">
            <QuickBuyContent token={token} onClose={onClose} onSuccess={onSuccess} />
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-green-500" />
            {title}
          </DialogTitle>
        </DialogHeader>
        <QuickBuyContent token={token} onClose={onClose} onSuccess={onSuccess} />
      </DialogContent>
    </Dialog>
  )
}

export default QuickBuyModal
