"use client"

/**
 * LendingTab Component - Full Lending Overview
 * Shows user's supplies and borrows from the lending protocol
 */

import { useEffect, useState, useCallback } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { observer } from "mobx-react-lite"
import { TabContainer } from "./shared/TabContainer"
import { handleImageError } from "./shared/utils"
import type { TabProps } from "./types"
import { useLending } from "@/hooks/useLending"
import { LENDING_RESERVES } from "@/config/lending"
import { formatUnits } from "viem"
import { RefreshCw, TrendingUp, TrendingDown, Shield, AlertTriangle, Wallet, CreditCard } from "lucide-react"
import { useRouter } from "next/navigation"

// Helper to format USD values
const formatUSD = (value: number): string => {
  if (value === 0) return "$0.00"
  if (value < 0.01) return "<$0.01"
  return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// Helper to format health factor
const formatHealthFactor = (healthFactor: bigint): string => {
  const hf = Number(healthFactor) / 1e18
  if (hf > 100) return ">100"
  return hf.toFixed(2)
}

// Helper to get health factor color
const getHealthFactorColor = (healthFactor: bigint): string => {
  const hf = Number(healthFactor) / 1e18
  if (hf >= 2) return "text-green-400"
  if (hf >= 1.5) return "text-yellow-400"
  if (hf >= 1.1) return "text-orange-400"
  return "text-red-400"
}

// Helper to get health factor badge variant
const getHealthFactorBadge = (healthFactor: bigint): "default" | "secondary" | "destructive" => {
  const hf = Number(healthFactor) / 1e18
  if (hf >= 1.5) return "default"
  if (hf >= 1.1) return "secondary"
  return "destructive"
}

export default observer(function LendingTab({ viewMode }: TabProps) {
  const router = useRouter()
  const {
    userPosition,
    userReserveBalances,
    isLoadingPosition,
    refreshPosition,
    isConnected
  } = useLending()

  const [activeSubTab, setActiveSubTab] = useState<"supplies" | "borrows">("supplies")
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [marketRates, setMarketRates] = useState<Map<string, { supplyAPY: string; borrowAPY: string }>>(new Map())

  // Fetch market rates from backend (real on-chain APY data)
  useEffect(() => {
    const fetchRates = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.gwei.exchange"
        const res = await fetch(`${apiUrl}/api/lending/markets`)
        const data = await res.json()
        if (data.success && Array.isArray(data.data)) {
          const rateMap = new Map<string, { supplyAPY: string; borrowAPY: string }>()
          data.data.forEach((m: { symbol: string; supplyAPY: string; borrowAPY: string }) => {
            rateMap.set(m.symbol, { supplyAPY: m.supplyAPY, borrowAPY: m.borrowAPY })
          })
          setMarketRates(rateMap)
        }
      } catch {
        // Silent — falls back to "—" display
      }
    }
    fetchRates()
  }, [])

  // Fetch position on mount
  useEffect(() => {
    if (isConnected) {
      refreshPosition()
    }
  }, [isConnected, refreshPosition])

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    await refreshPosition()
    setIsRefreshing(false)
  }, [refreshPosition])

  // Navigate to lending market for action
  const handleAction = (assetSymbol: string, action: "withdraw" | "repay") => {
    router.push(`/lend-market?symbol=${assetSymbol}&action=${action}`)
  }

  // Build supplies data
  const suppliesData = LENDING_RESERVES.map(reserve => {
    const balance = userReserveBalances.get(reserve.address.toLowerCase())
    return {
      symbol: reserve.symbol,
      name: reserve.name,
      address: reserve.address,
      logoUrl: reserve.logoUrl,
      decimals: reserve.decimals,
      suppliedAmount: balance?.suppliedAmountFormatted || "0",
      suppliedValueUSD: balance?.suppliedValueUSD || 0,
      apy: marketRates.get(reserve.symbol)?.supplyAPY || "—",
      isCollateral: reserve.usageAsCollateralEnabled,
    }
  }).filter(item => parseFloat(item.suppliedAmount) > 0)

  // Build borrows data
  const borrowsData = LENDING_RESERVES.map(reserve => {
    const balance = userReserveBalances.get(reserve.address.toLowerCase())
    return {
      symbol: reserve.symbol,
      name: reserve.name,
      address: reserve.address,
      logoUrl: reserve.logoUrl,
      decimals: reserve.decimals,
      borrowedAmount: balance?.borrowedAmountFormatted || "0",
      borrowedValueUSD: balance?.borrowedValueUSD || 0,
      apy: marketRates.get(reserve.symbol)?.borrowAPY || "—",
      rateMode: "Variable",
    }
  }).filter(item => parseFloat(item.borrowedAmount) > 0)

  // Position summary values
  const totalCollateralUSD = userPosition ? Number(userPosition.totalCollateralBase) / 1e8 : 0
  const totalDebtUSD = userPosition ? Number(userPosition.totalDebtBase) / 1e8 : 0
  const availableBorrowUSD = userPosition ? Number(userPosition.availableBorrowsBase) / 1e8 : 0
  const healthFactor = userPosition?.healthFactor || BigInt(0)
  const hasPosition = totalCollateralUSD > 0 || totalDebtUSD > 0

  return (
    <TabContainer
      header={{
        title: "Lending Overview",
        isLoading: isRefreshing,
        onRefresh: handleRefresh,
      }}
      isLoading={isLoadingPosition && !userPosition}
      isEmpty={!hasPosition && suppliesData.length === 0 && borrowsData.length === 0}
      emptyState={{
        title: "No lending positions",
        description: "Supply assets to the lending protocol to start earning interest",
        icon: "Wallet",
        actionLabel: "Go to Lending",
        onAction: () => router.push("/lend-market"),
      }}
    >
      {/* Position Summary Card */}
      {hasPosition && (
        <div className="mx-4 mb-4 p-4 bg-card3 rounded-lg border border-border">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Total Collateral */}
            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <Shield className="w-3 h-3" />
                <span>Total Collateral</span>
              </div>
              <span className="text-lg font-semibold text-green-400">
                {formatUSD(totalCollateralUSD)}
              </span>
            </div>

            {/* Total Debt */}
            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <CreditCard className="w-3 h-3" />
                <span>Total Debt</span>
              </div>
              <span className="text-lg font-semibold text-red-400">
                {formatUSD(totalDebtUSD)}
              </span>
            </div>

            {/* Available to Borrow */}
            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <Wallet className="w-3 h-3" />
                <span>Available to Borrow</span>
              </div>
              <span className="text-lg font-semibold text-white">
                {formatUSD(availableBorrowUSD)}
              </span>
            </div>

            {/* Health Factor */}
            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                {Number(healthFactor) / 1e18 < 1.5 ? (
                  <AlertTriangle className="w-3 h-3 text-yellow-400" />
                ) : (
                  <TrendingUp className="w-3 h-3" />
                )}
                <span>Health Factor</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-lg font-semibold ${getHealthFactorColor(healthFactor)}`}>
                  {totalDebtUSD > 0 ? formatHealthFactor(healthFactor) : "∞"}
                </span>
                {totalDebtUSD > 0 && (
                  <Badge variant={getHealthFactorBadge(healthFactor)} className="text-[10px]">
                    {Number(healthFactor) / 1e18 >= 1.5 ? "Safe" : Number(healthFactor) / 1e18 >= 1.1 ? "Caution" : "At Risk"}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub-tabs for Supplies and Borrows */}
      <div className="px-4">
        <Tabs value={activeSubTab} onValueChange={(v) => setActiveSubTab(v as "supplies" | "borrows")}>
          <TabsList className="bg-card3 mb-4">
            <TabsTrigger value="supplies" className="flex items-center gap-2">
              <TrendingUp className="w-3 h-3" />
              Your Supplies
              {suppliesData.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-[10px]">{suppliesData.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="borrows" className="flex items-center gap-2">
              <TrendingDown className="w-3 h-3" />
              Your Borrows
              {borrowsData.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-[10px]">{borrowsData.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Supplies Tab Content */}
          <TabsContent value="supplies" className="mt-0">
            {suppliesData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Wallet className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No assets supplied yet</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => router.push("/lend-market")}
                >
                  Supply Assets
                </Button>
              </div>
            ) : (
              <>
                {/* Table View */}
                {viewMode === "table" && (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Asset</TableHead>
                        <TableHead>Balance</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead>APY</TableHead>
                        <TableHead>Collateral</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {suppliesData.map((item) => (
                        <TableRow key={item.address} className="hover:bg-gray-800/50">
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <img
                                src={item.logoUrl || "https://s2.coinmarketcap.com/static/img/coins/64x64/1.png"}
                                alt={item.symbol}
                                className="w-8 h-8 rounded-full"
                                onError={handleImageError}
                              />
                              <div>
                                <div className="font-medium text-white">{item.symbol}</div>
                                <div className="text-xs text-muted-foreground">{item.name}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-white font-medium">
                            {parseFloat(item.suppliedAmount).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                          </TableCell>
                          <TableCell className="text-green-400">
                            {formatUSD(item.suppliedValueUSD)}
                          </TableCell>
                          <TableCell className="text-green-400">{item.apy}</TableCell>
                          <TableCell>
                            <Badge variant={item.isCollateral ? "default" : "secondary"}>
                              {item.isCollateral ? "Yes" : "No"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleAction(item.symbol, "withdraw")}
                            >
                              Withdraw
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}

                {/* Card View */}
                {viewMode === "card" && (
                  <div className="space-y-3">
                    {suppliesData.map((item) => (
                      <div key={item.address} className="bg-card3 rounded-lg p-4 border border-border">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={item.logoUrl || "https://s2.coinmarketcap.com/static/img/coins/64x64/1.png"}
                              alt={item.symbol}
                              className="w-10 h-10 rounded-full"
                              onError={handleImageError}
                            />
                            <div>
                              <div className="font-medium text-white">{item.symbol}</div>
                              <div className="text-xs text-muted-foreground">{item.name}</div>
                            </div>
                          </div>
                          <Badge variant={item.isCollateral ? "default" : "secondary"}>
                            {item.isCollateral ? "Collateral" : "Not Collateral"}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-4 mb-3">
                          <div>
                            <div className="text-xs text-muted-foreground">Balance</div>
                            <div className="text-white font-medium">
                              {parseFloat(item.suppliedAmount).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-muted-foreground">Value</div>
                            <div className="text-green-400 font-medium">{formatUSD(item.suppliedValueUSD)}</div>
                          </div>
                          <div>
                            <div className="text-xs text-muted-foreground">APY</div>
                            <div className="text-green-400 font-medium">{item.apy}</div>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => handleAction(item.symbol, "withdraw")}
                        >
                          Withdraw
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </TabsContent>

          {/* Borrows Tab Content */}
          <TabsContent value="borrows" className="mt-0">
            {borrowsData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No active borrows</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => router.push("/lend-market")}
                >
                  Borrow Assets
                </Button>
              </div>
            ) : (
              <>
                {/* Table View */}
                {viewMode === "table" && (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Asset</TableHead>
                        <TableHead>Debt</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead>APY</TableHead>
                        <TableHead>Rate Mode</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {borrowsData.map((item) => (
                        <TableRow key={item.address} className="hover:bg-gray-800/50">
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <img
                                src={item.logoUrl || "https://s2.coinmarketcap.com/static/img/coins/64x64/1.png"}
                                alt={item.symbol}
                                className="w-8 h-8 rounded-full"
                                onError={handleImageError}
                              />
                              <div>
                                <div className="font-medium text-white">{item.symbol}</div>
                                <div className="text-xs text-muted-foreground">{item.name}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-white font-medium">
                            {parseFloat(item.borrowedAmount).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                          </TableCell>
                          <TableCell className="text-red-400">
                            {formatUSD(item.borrowedValueUSD)}
                          </TableCell>
                          <TableCell className="text-red-400">{item.apy}</TableCell>
                          <TableCell>
                            <Badge variant="secondary">{item.rateMode}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleAction(item.symbol, "repay")}
                            >
                              Repay
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}

                {/* Card View */}
                {viewMode === "card" && (
                  <div className="space-y-3">
                    {borrowsData.map((item) => (
                      <div key={item.address} className="bg-card3 rounded-lg p-4 border border-border">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={item.logoUrl || "https://s2.coinmarketcap.com/static/img/coins/64x64/1.png"}
                              alt={item.symbol}
                              className="w-10 h-10 rounded-full"
                              onError={handleImageError}
                            />
                            <div>
                              <div className="font-medium text-white">{item.symbol}</div>
                              <div className="text-xs text-muted-foreground">{item.name}</div>
                            </div>
                          </div>
                          <Badge variant="secondary">{item.rateMode}</Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-4 mb-3">
                          <div>
                            <div className="text-xs text-muted-foreground">Debt</div>
                            <div className="text-white font-medium">
                              {parseFloat(item.borrowedAmount).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-muted-foreground">Value</div>
                            <div className="text-red-400 font-medium">{formatUSD(item.borrowedValueUSD)}</div>
                          </div>
                          <div>
                            <div className="text-xs text-muted-foreground">APY</div>
                            <div className="text-red-400 font-medium">{item.apy}</div>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => handleAction(item.symbol, "repay")}
                        >
                          Repay
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </TabContainer>
  )
})
