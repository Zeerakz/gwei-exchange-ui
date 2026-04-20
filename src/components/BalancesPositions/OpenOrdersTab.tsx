"use client"

/**
 * OpenOrdersTab Component - Refactored for Industrial Standards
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
import { LAYOUT } from "./constants"

export default observer(function OpenOrdersTab({ viewMode }: TabProps) {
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
        title: "Open Orders",
        isLoading,
        onRefresh: handleRefresh,
      }}
      isLoading={isLoading}
      isEmpty={store.ordersData.length === 0}
      emptyState={{
        title: "No open orders",
        description: "Create limit orders to see them here",
        icon: "List",
      }}
    >
      {store.ordersData.length > 0 && (
          <>
            {/* Table View */}
            {viewMode === "table" && (
              <>
                {/* Desktop Table */}
                <div className="w-full hidden md:block">
                  <Table className="relative">
                    <TableHeader className="sticky top-[50px] z-10 bg-card2 border-b">
                    <TableRow>
                      <TableHead className="bg-card2">Pair</TableHead>
                      <TableHead className="bg-card2">Type</TableHead>
                      <TableHead className="bg-card2">Side</TableHead>
                      <TableHead className="bg-card2">Amount</TableHead>
                      <TableHead className="bg-card2">Price</TableHead>
                      <TableHead className="bg-card2">Filled</TableHead>
                      <TableHead className="bg-card2">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                  {store.ordersData.map((item, index) => (
                    <TableRow key={index} className="cursor-pointer hover:bg-gray-800 transition-colors h-[72px]">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <img
                            src={getCoinIcon(item.pair)}
                            alt={`${item.pair} logo`}
                            className="h-8 w-8 rounded-full"
                            onError={handleImageError}
                          />
                          <div className="font-medium text-white">{item.pair}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {item.type.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={item.side === 'buy' ? 'default' : 'destructive'} className="text-xs">
                          {item.side.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-white">{item.amount}</TableCell>
                      <TableCell>{item.price}</TableCell>
                      <TableCell>{item.filled}</TableCell>
                      <TableCell>
                        <Badge variant={item.status === 'partial' ? 'secondary' : 'outline'}>
                          {item.status}
                        </Badge>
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
                      <TableHead className="bg-card2">Order / Type</TableHead>
                      <TableHead className="bg-card2 text-right">Price / Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {store.ordersData.map((item, index) => (
                      <TableRow key={index} className="cursor-pointer hover:bg-gray-800 transition-colors">
                        <TableCell className="py-3">
                          <div className="flex items-center gap-2">
                            <img
                              src={getCoinIcon(item.pair)}
                              alt={`${item.pair} logo`}
                              className="h-8 w-8 rounded-full"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'
                              }}
                            />
                            <div className="flex flex-col">
                              <span className="text-sm font-medium text-white">{item.pair}</span>
                              <div className="flex items-center gap-1 mt-0.5">
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
                                  {item.type.toUpperCase()}
                                </Badge>
                                <Badge variant={item.side === 'buy' ? 'default' : 'destructive'} className="text-[10px] px-1.5 py-0 h-4">
                                  {item.side.toUpperCase()}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1">
                              <span className="text-sm font-medium">{item.price}</span>
                              <Badge variant={item.status === 'partial' ? 'secondary' : 'outline'} className="text-[10px] px-1.5 py-0">
                                {item.status}
                              </Badge>
                            </div>
                            <div className="flex gap-1 text-[9px]">
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Amt:</span> {item.amount}
                              </div>
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Fill:</span> {item.filled}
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
              {store.ordersData.map((item, index) => (
                <div key={index} className="bg-card3 rounded-lg p-4 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={getCoinIcon(item.pair)}
                        alt={`${item.pair} logo`}
                        className="h-10 w-10 rounded-full"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'
                        }}
                      />
                      <div>
                        <div className="font-medium text-white text-base">{item.pair}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {item.type.toUpperCase()}
                          </Badge>
                          <Badge variant={item.side === 'buy' ? 'default' : 'destructive'} className="text-xs">
                            {item.side.toUpperCase()}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <Badge variant={item.status === 'partial' ? 'secondary' : 'outline'} className="text-xs">
                      {item.status}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Amount</div>
                      <div className="text-white font-medium text-sm">{item.amount}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Price</div>
                      <div className="text-gray-400 text-sm">{item.price}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Filled</div>
                      <div className="text-gray-400 text-sm">{item.filled}</div>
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