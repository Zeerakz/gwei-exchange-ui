"use client"

/**
 * BorrowsTab Component - Refactored for Industrial Standards
 * Uses TabContainer wrapper and shared utilities
 */

import { useState, useCallback } from "react"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { getCoinIcon } from "@/utils/portfolioData"
import { balancesPositionsStore } from "@/stores/balancesPositionsStore"
import { observer } from "mobx-react-lite"
import { TabContainer } from "./shared/TabContainer"
import { handleImageError } from "./shared/utils"
import type { TabProps } from "./types"
import { LAYOUT, DEFAULT_TOKEN_IMAGE } from "./constants"

export default observer(function BorrowsTab({ viewMode }: TabProps) {
  const store = balancesPositionsStore
  const [isLoading, setIsLoading] = useState(false)

  const handleRefresh = useCallback(async () => {
    setIsLoading(true)
    await new Promise(resolve => setTimeout(resolve, 1000))
    setIsLoading(false)
  }, [])

  return (
    <TabContainer
      header={{
        title: "Active Borrows",
        isLoading,
        onRefresh: handleRefresh,
      }}
      isLoading={isLoading}
      isEmpty={store.borrowsData.length === 0}
      emptyState={{
        title: "No active borrows",
        description: "Use the lending feature to start borrowing assets",
        icon: "CreditCard",
      }}
    >
      {store.borrowsData.length > 0 && (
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
                      <TableHead className="bg-card2">Borrowed Amount</TableHead>
                      <TableHead className="bg-card2">Collateral</TableHead>
                      <TableHead className="bg-card2">Interest Rate</TableHead>
                      <TableHead className="bg-card2">Health Factor</TableHead>
                      <TableHead className="bg-card2">Liquidation Price</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                  {store.borrowsData.map((item, index) => (
                    <TableRow key={index} className="cursor-pointer hover:bg-gray-800 transition-colors h-[72px]">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <img
                            src={getCoinIcon(item.asset)}
                            alt={`${item.asset} logo`}
                            className="h-8 w-8 rounded-full"
                            onError={handleImageError}
                          />
                          <div className="font-medium text-white">{item.asset}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-white">{item.borrowedAmount}</TableCell>
                      <TableCell>{item.collateralAmount}</TableCell>
                      <TableCell className="text-red-400">{item.interestRate}</TableCell>
                      <TableCell>
                        <Badge variant={parseFloat(item.healthFactor) > 1.5 ? "default" : "destructive"}>
                          {item.healthFactor}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-red-400">{item.liquidationPrice}</TableCell>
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
                      <TableHead className="bg-card2">Borrow / Amount</TableHead>
                      <TableHead className="bg-card2 text-right">Health / Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {store.borrowsData.map((item, index) => (
                      <TableRow key={index} className="cursor-pointer hover:bg-gray-800 transition-colors">
                        <TableCell className="py-3">
                          <div className="flex items-center gap-2">
                            <img
                              src={getCoinIcon(item.asset)}
                              alt={`${item.asset} logo`}
                              className="h-8 w-8 rounded-full"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'
                              }}
                            />
                            <div className="flex flex-col">
                              <span className="text-sm font-medium text-white">{item.asset}</span>
                              <div className="text-xs text-muted-foreground">
                                {item.borrowedAmount}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-2">
                              <Badge variant={parseFloat(item.healthFactor) > 1.5 ? "default" : "destructive"} className="text-[10px] px-1.5 py-0">
                                {item.healthFactor}
                              </Badge>
                              <span className="text-red-400 text-xs">{item.interestRate}</span>
                            </div>
                            <div className="flex gap-1 text-[9px]">
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Col:</span> {item.collateralAmount}
                              </div>
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Liq:</span> {item.liquidationPrice}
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
              {store.borrowsData.map((item, index) => (
                <div key={index} className="bg-card3 rounded-lg p-4 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={getCoinIcon(item.asset)}
                        alt={`${item.asset} logo`}
                        className="h-10 w-10 rounded-full"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'
                        }}
                      />
                      <div className="font-medium text-white text-base">{item.asset}</div>
                    </div>
                    <Badge variant={parseFloat(item.healthFactor) > 1.5 ? "default" : "destructive"} className="text-xs">
                      {item.healthFactor}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Borrowed</div>
                      <div className="text-white font-medium text-sm">{item.borrowedAmount}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Collateral</div>
                      <div className="text-gray-400 text-sm">{item.collateralAmount}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Interest Rate</div>
                      <div className="text-red-400 text-sm">{item.interestRate}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Liquidation</div>
                      <div className="text-red-400 text-sm">{item.liquidationPrice}</div>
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