"use client"

/**
 * FillHistoryTab Component - Refactored for Industrial Standards
 */

import { useState, useCallback } from "react"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Clock } from "lucide-react"
import { getCoinIcon } from "@/utils/portfolioData"
import { balancesPositionsStore } from "@/stores/balancesPositionsStore"
import { observer } from "mobx-react-lite"
import { TabContainer } from "./shared/TabContainer"
import { handleImageError, formatTime } from "./shared/utils"
import type { TabProps } from "./types"
import { LAYOUT } from "./constants"

export default observer(function FillHistoryTab({ viewMode }: TabProps) {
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
        title: "Fill History",
        isLoading,
        onRefresh: handleRefresh,
      }}
      isLoading={isLoading}
      isEmpty={store.historyData.length === 0}
      emptyState={{
        title: "No fill history",
        description: "Your executed trades will appear here",
        icon: "History",
      }}
    >
      {store.historyData.length > 0 && (
          <>
            {/* Table View */}
            {viewMode === "table" && (
              <>
                {/* Desktop Table */}
                <div className="w-full hidden md:block">
                  <Table className="relative">
                    <TableHeader className="sticky top-[50px] z-10 bg-card2 border-b">
                    <TableRow>
                      <TableHead className="bg-card2">Time</TableHead>
                      <TableHead className="bg-card2">Pair</TableHead>
                      <TableHead className="bg-card2">Side</TableHead>
                      <TableHead className="bg-card2">Amount</TableHead>
                      <TableHead className="bg-card2">Price</TableHead>
                      <TableHead className="bg-card2">Total</TableHead>
                      <TableHead className="bg-card2">Fee</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                  {store.historyData.map((item, index) => (
                    <TableRow key={index} className="cursor-pointer hover:bg-gray-800 transition-colors h-[72px]">
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span className="text-xs">
                            {formatTime(item.timestamp)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <img
                            src={getCoinIcon(item.pair)}
                            alt={`${item.pair} logo`}
                            className="h-6 w-6 rounded-full"
                            onError={handleImageError}
                          />
                          <div className="font-medium text-white">{item.pair}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={item.side === 'buy' ? 'default' : 'destructive'} className="text-xs">
                          {item.side.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-white">{item.amount}</TableCell>
                      <TableCell>{item.price}</TableCell>
                      <TableCell className="text-white">{item.total}</TableCell>
                      <TableCell className="text-muted-foreground">{item.fee}</TableCell>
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
                      <TableHead className="bg-card2">Trade / Time</TableHead>
                      <TableHead className="bg-card2 text-right">Price / Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {store.historyData.map((item, index) => (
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
                                <Clock className="h-3 w-3" />
                                <span className="text-[10px] text-muted-foreground">
                                  {new Date(item.timestamp).toLocaleTimeString()}
                                </span>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1">
                              <Badge variant={item.side === 'buy' ? 'default' : 'destructive'} className="text-[10px] px-1.5 py-0 h-4">
                                {item.side.toUpperCase()}
                              </Badge>
                              <span className="text-sm font-medium">{item.price}</span>
                            </div>
                            <div className="flex gap-1 text-[9px]">
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Tot:</span> {item.total}
                              </div>
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Fee:</span> {item.fee}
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
              {store.historyData.map((item, index) => (
                <div key={index} className="bg-card3 rounded-lg p-4 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={getCoinIcon(item.pair)}
                        alt={`${item.pair} logo`}
                        className="h-8 w-8 rounded-full"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'
                        }}
                      />
                      <div>
                        <div className="font-medium text-white text-base">{item.pair}</div>
                        <div className="flex items-center gap-1 mt-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            {new Date(item.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Badge variant={item.side === 'buy' ? 'default' : 'destructive'} className="text-xs">
                      {item.side.toUpperCase()}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Amount</div>
                      <div className="text-white font-medium text-sm">{item.amount}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Price</div>
                      <div className="text-gray-400 text-sm">{item.price}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Total</div>
                      <div className="text-white font-medium text-sm">{item.total}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Fee</div>
                      <div className="text-muted-foreground text-sm">{item.fee}</div>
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