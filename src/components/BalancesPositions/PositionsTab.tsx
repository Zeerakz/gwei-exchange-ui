"use client"

/**
 * PositionsTab Component - Refactored for Industrial Standards
 * Uses TabContainer wrapper and shared utilities
 * UI remains exactly the same
 */

import { useState, useCallback, useMemo } from "react"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TrendingUp, TrendingDown } from "lucide-react"
import { balancesPositionsStore } from "@/stores/balancesPositionsStore"
import { observer } from "mobx-react-lite"
import { TabContainer } from "./shared/TabContainer"
import { handleImageError } from "./shared/utils"
import type { TabProps } from "./types"
import { LAYOUT, DEFAULT_TOKEN_IMAGE } from "./constants"

export default observer(function PositionsTab({ viewMode }: TabProps) {
  const store = balancesPositionsStore
  const [isLoading, setIsLoading] = useState(false)

  // Memoized total PnL
  const totalUnrealizedPnL = useMemo(() => store.totalUnrealizedPnL, [store.totalUnrealizedPnL])

  const handleRefresh = useCallback(async () => {
    setIsLoading(true)
    // Simulate refresh - replace with actual data fetching
    await new Promise(resolve => setTimeout(resolve, 1000))
    setIsLoading(false)
  }, [])

  return (
    <TabContainer
      header={{
        title: "Open Positions",
        badge: totalUnrealizedPnL !== 0 ? {
          value: totalUnrealizedPnL,
          variant: totalUnrealizedPnL >= 0 ? "default" : "destructive"
        } : undefined,
        isLoading,
        onRefresh: handleRefresh,
      }}
      isLoading={isLoading}
      isEmpty={store.positionsData.length === 0}
      emptyState={{
        title: "No open positions",
        description: "Start trading to see your positions here",
        icon: "Activity",
      }}
    >
      {store.positionsData.length > 0 && (
          <>
            {/* Table View */}
            {viewMode === "table" && (
              <>
                {/* Desktop Table */}
                <div className="w-full hidden md:block">
                  <Table className="relative">
                    <TableHeader className="sticky top-[50px] z-10 bg-card2 border-b">
                    <TableRow>
                      <TableHead className="bg-card2">Asset</TableHead>
                      <TableHead className="bg-card2">Side/Leverage</TableHead>
                      <TableHead className="bg-card2">Position Size</TableHead>
                      <TableHead className="bg-card2">Entry Price</TableHead>
                      <TableHead className="bg-card2">Current Price</TableHead>
                      <TableHead className="bg-card2">PNL</TableHead>
                      <TableHead className="bg-card2">PNL %</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                  {store.positionsData.map((item, index) => (
                    <TableRow key={index} className="cursor-pointer hover:bg-gray-800 transition-colors h-[72px]">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <img
                            src={item.image || DEFAULT_TOKEN_IMAGE}
                            alt={`${item.asset} logo`}
                            className="h-8 w-8 rounded-full"
                            onError={handleImageError}
                          />
                          <div className="font-medium text-white">{item.asset}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge variant={item.side === 'long' ? 'default' : 'destructive'} className="text-xs">
                            {item.side?.toUpperCase()}
                          </Badge>
                          {item.leverage && (
                            <span className="text-xs text-muted-foreground">{item.leverage}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-white">{item.positionSize}</TableCell>
                      <TableCell>{item.entryPrice}</TableCell>
                      <TableCell className="text-white">{item.currentPrice}</TableCell>
                      <TableCell className={`font-medium ${item.pnl.startsWith('+') ? "text-green-500" : "text-red-500"}`}>
                        <div className="flex items-center gap-1">
                          {item.pnl.startsWith('+') ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                          {item.pnl}
                        </div>
                      </TableCell>
                      <TableCell className={`font-medium ${item.pnlPercentage.startsWith('+') ? "text-green-500" : "text-red-500"}`}>
                        {item.pnlPercentage}
                      </TableCell>
                    </TableRow>
                  ))}
                  </TableBody>
                </Table>
              </div>

                {/* Mobile Table */}
                <div className="w-full md:hidden">
                  <Table className="relative">
                    <TableHeader className="sticky top-[52px] z-10 bg-card2 border-b">
                    <TableRow>
                      <TableHead className="bg-card2">Position / Side</TableHead>
                      <TableHead className="bg-card2 text-right">PNL / Prices</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {store.positionsData.map((item, index) => (
                      <TableRow key={index} className="cursor-pointer hover:bg-gray-800 transition-colors">
                        <TableCell className="py-3">
                          <div className="flex items-center gap-2">
                            <img
                              src={item.image || 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'}
                              alt={`${item.asset} logo`}
                              className="h-8 w-8 rounded-full"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'
                              }}
                            />
                            <div className="flex flex-col">
                              <span className="text-sm font-medium text-white">{item.asset}</span>
                              <div className="flex items-center gap-1 mt-0.5">
                                <Badge variant={item.side === 'long' ? 'default' : 'destructive'} className="text-[10px] px-1.5 py-0 h-4">
                                  {item.side?.toUpperCase()}
                                </Badge>
                                {item.leverage && (
                                  <span className="text-[10px] text-muted-foreground">{item.leverage}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1">
                              {item.pnl.startsWith('+') ? <TrendingUp className="h-3 w-3 text-green-500" /> : <TrendingDown className="h-3 w-3 text-red-500" />}
                              <span className={`font-medium text-sm ${item.pnl.startsWith('+') ? 'text-green-500' : 'text-red-500'}`}>
                                {item.pnl} ({item.pnlPercentage})
                              </span>
                            </div>
                            <div className="flex gap-1 text-[9px]">
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Entry:</span> {item.entryPrice}
                              </div>
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Now:</span> {item.currentPrice}
                              </div>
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
            <div className="px-4 pb-4 space-y-3">
              {store.positionsData.map((item, index) => (
                <div key={index} className="bg-card3 rounded-lg p-4 border border-border hover:border-primary/50 transition-colors">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.image || 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'}
                        alt={`${item.asset} logo`}
                        className="h-10 w-10 rounded-full"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'
                        }}
                      />
                      <div>
                        <div className="font-medium text-white text-base">{item.asset}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant={item.side === 'long' ? 'default' : 'destructive'} className="text-xs">
                            {item.side?.toUpperCase()}
                          </Badge>
                          {item.leverage && (
                            <span className="text-xs text-muted-foreground">{item.leverage}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-medium text-base ${item.pnl.startsWith('+') ? "text-green-500" : "text-red-500"}`}>
                        <div className="flex items-center gap-1">
                          {item.pnl.startsWith('+') ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                          {item.pnl}
                        </div>
                      </div>
                      <div className={`text-sm ${item.pnlPercentage.startsWith('+') ? "text-green-500" : "text-red-500"}`}>
                        {item.pnlPercentage}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Size</div>
                      <div className="text-white font-medium text-sm">{item.positionSize}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Entry</div>
                      <div className="text-gray-400 text-sm">{item.entryPrice}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Current</div>
                      <div className="text-white font-medium text-sm">{item.currentPrice}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            )}
          </>
      )}
    </TabContainer>
  )
})