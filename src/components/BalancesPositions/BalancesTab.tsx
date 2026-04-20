"use client"

/**
 * BalancesTab Component - Industrial Standard (Uniswap/Pancakeswap Pattern)
 *
 * Architecture:
 * - React Query for data fetching (same as /market, /spot)
 * - Address-based token identification (NOT symbol - symbols can duplicate!)
 * - On-demand fetching (no auto-polling to reduce server load)
 * - Refresh after transactions or manual user action
 * - Proper loading/error states
 * - Optimized caching and revalidation
 * - TypeScript type safety
 * - UI remains EXACTLY the same
 */

import { useMemo, useCallback } from "react"
import { useWallets } from "@/providers/wallet-provider"
import { Address } from "viem"
import { observer } from "mobx-react-lite"
import networkStore from "@/stores/networkStore"

import { useTokenBalances, getTotalUsdValue } from "@/hooks/api/useTokenBalances"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TabContainer } from "./shared/TabContainer"
import type { BalancesTabProps, TokenBalance } from "./types"
import { DEFAULT_TOKEN_IMAGE, LAYOUT } from "./constants"
import { getCoinIcon } from "@/utils/portfolioData"

// ========================================
// Helper Functions - Pure, testable
// ========================================

function getTokenIcon(symbol: string): string {
  return getCoinIcon(symbol) || DEFAULT_TOKEN_IMAGE
}

function handleImageError(e: React.SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.src = DEFAULT_TOKEN_IMAGE
}

// ========================================
// Main Component
// ========================================

export default observer(function BalancesTab({
  viewMode,
  selectedRow,
  onSelectRow,
}: BalancesTabProps) {
  const { state } = useWallets()
  const walletAddress = state.selectedAccount?.address
  const currentNetwork = networkStore.currentNetwork

  // Fetch balances with React Query (Industrial Standard Pattern)
  // No auto-polling - balances refresh on-demand or after transactions
  const {
    data: balanceData,
    isLoading,
    error,
    refetch
  } = useTokenBalances({
    address: walletAddress as Address | undefined,
    network: currentNetwork,
    // No refetchInterval - on-demand only (reduces server load by ~360 req/hr)
  })

  // Format balance data for display - Memoized for performance
  // Only show tokens with non-zero balance
  const formattedBalances = useMemo<TokenBalance[]>(() => {
    if (!balanceData?.balances) return []

    return balanceData.balances
      .filter(balance => parseFloat(balance.formatted) > 0) // Only non-zero balances
      .map(balance => ({
        asset: balance.name,
        symbol: balance.symbol,
        image: getTokenIcon(balance.symbol),
        totalBalance: balance.formatted,
        availableBalance: balance.formatted, // TODO: subtract locked/orders
        usdValue: balance.usdValue,
        apy: "0.00%", // TODO: integrate with lending APY
      }))
  }, [balanceData])

  // Calculate total portfolio value
  const totalPortfolioValue = balanceData?.totalUsdValue || 0

  // Refresh handler
  const handleRefresh = useCallback(() => {
    refetch()
  }, [refetch])

  // Row selection handler - useCallback
  const handleRowClick = useCallback((index: number) => {
    onSelectRow(index)
  }, [onSelectRow])

  // ========================================
  // Render Content
  // ========================================

  return (
    <TabContainer
      header={{
        title: "Portfolio Balance",
        badge: totalPortfolioValue > 0 ? {
          value: `$${totalPortfolioValue.toFixed(2)}`,
          variant: "secondary"
        } : undefined,
        isLoading: isLoading,
        onRefresh: handleRefresh,
        disabled: !walletAddress,
      }}
      isLoading={isLoading}
      isEmpty={formattedBalances.length === 0}
      emptyState={{
        title: "No balances found",
        description: walletAddress
          ? "No tokens found in your wallet"
          : "Connect your wallet to see balances",
        icon: "Wallet",
      }}
      error={error ? `Failed to fetch balances: ${error.message}` : null}
    >
      {/* Table View */}
      {viewMode === "table" && (
        <>
          {/* Desktop Table */}
          <div className="hidden w-full md:block">
            <Table className="relative">
              <TableHeader className={`sticky top-[${LAYOUT.DESKTOP_HEADER_HEIGHT}px] z-10 border-b bg-card2`}>
                <TableRow>
                  <TableHead className="bg-card2">Asset</TableHead>
                  <TableHead className="bg-card2">Total Balance</TableHead>
                  <TableHead className="bg-card2">Available Balance</TableHead>
                  <TableHead className="bg-card2">USD Value</TableHead>
                  <TableHead className="bg-card2">APY</TableHead>
                  <TableHead className="bg-card2">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {formattedBalances.map((item, index) => (
                  <TableRow
                    key={`${item.symbol}-${index}`}
                    onClick={() => handleRowClick(index)}
                    className={`h-[${LAYOUT.TABLE_ROW_HEIGHT}px] cursor-pointer transition-colors hover:bg-gray-800 ${selectedRow === index ? "bg-gray-800/50" : ""}`}
                  >
                    <TableCell className="py-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={item.image}
                          alt={`${item.symbol} logo`}
                          className="h-8 w-8 rounded-full"
                          onError={handleImageError}
                        />
                        <div className="flex flex-col">
                          <span className="font-medium text-white">
                            {item.asset}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {item.symbol}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <span className="font-medium">
                        {item.totalBalance}
                      </span>
                    </TableCell>
                    <TableCell className="py-4">
                      <span className="text-muted-foreground">
                        {item.availableBalance}
                      </span>
                    </TableCell>
                    <TableCell className="py-4">
                      {item.usdValue ? (
                        <span className="font-medium">
                          ${item.usdValue.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">$0.00</span>
                      )}
                    </TableCell>
                    <TableCell className="py-4">
                      <span className="font-semibold text-green-500">
                        {item.apy}
                      </span>
                    </TableCell>
                    <TableCell className="py-4">
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" size="sm">
                            Actions
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent>
                          <div className="space-y-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full"
                            >
                              Swap
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full"
                            >
                              Send
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full"
                            >
                              Trade
                            </Button>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Table */}
          <div className="w-full md:hidden">
            <Table className="relative">
              <TableHeader className={`sticky top-[${LAYOUT.MOBILE_HEADER_HEIGHT}px] z-10 border-b bg-card2`}>
                <TableRow>
                  <TableHead className="bg-card2">
                    Asset / Balance
                  </TableHead>
                  <TableHead className="bg-card2 text-right">
                    Value / APY
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {formattedBalances.map((item, index) => (
                  <TableRow
                    key={`${item.symbol}-mobile-${index}`}
                    onClick={() => handleRowClick(index)}
                    className={`cursor-pointer transition-colors hover:bg-gray-800 ${selectedRow === index ? "bg-gray-800/50" : ""}`}
                  >
                    <TableCell className="py-3">
                      <div className="flex items-center gap-2">
                        <img
                          src={item.image}
                          alt={`${item.symbol} logo`}
                          className="h-8 w-8 rounded-full"
                          onError={handleImageError}
                        />
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-white">
                            {item.asset}
                          </span>
                          <div className="text-xs text-muted-foreground">
                            {item.totalBalance} {item.symbol}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {item.usdValue
                              ? `$${item.usdValue.toFixed(2)}`
                              : "$0.00"}
                          </span>
                          {parseFloat(item.apy) > 0 && (
                            <Badge
                              variant="secondary"
                              className="px-1.5 py-0 text-[10px] text-green-500"
                            >
                              {item.apy}
                            </Badge>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-5 px-2 py-0.5 text-[10px]"
                          >
                            Trade
                          </Button>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-5 px-2 py-0.5 text-[10px]"
                              >
                                More
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-32">
                              <div className="space-y-1">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-7 w-full text-xs"
                                >
                                  Swap
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-7 w-full text-xs"
                                >
                                  Send
                                </Button>
                              </div>
                            </PopoverContent>
                          </Popover>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {/* Card View */}
      {viewMode === "card" && (
        <div className="space-y-3 px-4 pb-4">
          {formattedBalances.map((item, index) => (
            <div
              key={`${item.symbol}-card-${index}`}
              onClick={() => handleRowClick(index)}
              className={`cursor-pointer rounded-lg border bg-card3 p-4 transition-colors ${
                selectedRow === index
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={item.image}
                    alt={`${item.symbol} logo`}
                    className="h-10 w-10 rounded-full"
                    onError={handleImageError}
                  />
                  <div>
                    <div className="text-base font-medium text-white">
                      {item.asset}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {item.symbol}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-medium text-green-500">
                    {item.apy}
                  </div>
                  <div className="text-xs text-muted-foreground">APY</div>
                </div>
              </div>

              <div className="mb-4 grid grid-cols-2 gap-4">
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">
                    Total Balance
                  </div>
                  <div className="text-sm font-medium text-white">
                    {item.totalBalance}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">
                    Available
                  </div>
                  <div className="text-sm text-gray-400">
                    {item.availableBalance}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">
                    USD Value
                  </div>
                  {item.usdValue ? (
                    <div className="text-base font-medium text-white">
                      ${item.usdValue.toFixed(2)}
                    </div>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      $0.00
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="px-3 py-1 text-xs"
                  >
                    Trade
                  </Button>
                  <Popover>
                    <PopoverTrigger>
                      <Button
                        variant="outline"
                        size="sm"
                        className="px-3 py-1 text-xs"
                      >
                        More
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-40">
                      <div className="space-y-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-full text-xs"
                        >
                          Swap
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-full text-xs"
                        >
                          Send
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </TabContainer>
  )
})
