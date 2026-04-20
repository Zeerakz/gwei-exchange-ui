"use client"

/**
 * OrderHistoryTab Component - Refactored for Industrial Standards
 */

import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ExternalLink, Shield } from "lucide-react"
import { getCoinIcon } from "@/utils/portfolioData"
import { usePermit2 } from "@/hooks/usePermit2"
import { useWallets } from "@/providers/wallet-provider"
import { TabContainer } from "./shared/TabContainer"
import { handleImageError, formatDateTime } from "./shared/utils"
import type { TabProps } from "./types"
import { LAYOUT } from "./constants"

export default function OrderHistoryTab({ viewMode }: TabProps) {
  const [orderHistory, setOrderHistory] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const permit2 = usePermit2()
  const { state } = useWallets()
  const walletAddress = state.selectedAccount?.address

  // Fetch transaction history from blockchain (mock for now)
  const fetchOrderHistory = useCallback(async () => {
    if (!walletAddress || !permit2.isConnected) return

    setIsLoading(true)
    try {
      // In production, fetch actual transaction history from blockchain
      // For now, using mock data
      const mockHistory = [
        {
          timestamp: new Date().toISOString(),
          type: 'swap',
          asset: 'WMON',
          amount: '100.00',
          price: '$1.50',
          status: 'completed',
          hash: '0x1234...5678',
        },
        {
          timestamp: new Date(Date.now() - 86400000).toISOString(),
          type: 'transfer_in',
          asset: 'USDT',
          amount: '500.00',
          price: '$1.00',
          status: 'completed',
          hash: '0xabcd...efgh',
        },
      ]

      setOrderHistory(mockHistory)
    } catch (error) {
      console.error("Failed to fetch order history:", error)
    } finally {
      setIsLoading(false)
    }
  }, [walletAddress, permit2.isConnected])

  useEffect(() => {
    if (walletAddress && permit2.isConnected) {
      fetchOrderHistory()
    }
  }, [walletAddress, permit2.isConnected, fetchOrderHistory])

  return (
    <TabContainer
      header={{
        title: "Transaction History",
        icon: (
          <div className="flex items-center gap-1">
            <Shield className="h-3 w-3 text-green-500" />
            <span className="text-xs text-green-500">Permit2</span>
          </div>
        ),
        isLoading,
        onRefresh: fetchOrderHistory,
        disabled: !walletAddress,
      }}
      isLoading={isLoading}
      isEmpty={orderHistory.length === 0}
      emptyState={{
        title: "No transaction history",
        description: "Your Permit2 transactions will appear here",
        icon: "FileText",
      }}
    >
      {orderHistory.length > 0 && (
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
                      <TableHead className="bg-card2">Type</TableHead>
                      <TableHead className="bg-card2">Asset</TableHead>
                      <TableHead className="bg-card2">Amount</TableHead>
                      <TableHead className="bg-card2">Price</TableHead>
                      <TableHead className="bg-card2">Status</TableHead>
                      <TableHead className="bg-card2">Hash</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                  {orderHistory.map((item, index) => (
                    <TableRow key={index} className="cursor-pointer hover:bg-gray-800 transition-colors h-[72px]">
                      <TableCell>
                        <span className="text-xs">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={item.type === 'transfer_in' ? 'default' : item.type === 'swap' ? 'secondary' : 'destructive'}
                          className="text-xs"
                        >
                          {item.type.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <img
                            src={getCoinIcon(item.asset)}
                            alt={`${item.asset} logo`}
                            className="h-6 w-6 rounded-full"
                            onError={handleImageError}
                          />
                          <div className="font-medium text-white">{item.asset}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-white">{item.amount}</TableCell>
                      <TableCell>{item.price}</TableCell>
                      <TableCell>
                        <Badge variant={item.status === 'completed' ? 'default' : 'secondary'}>
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" className="text-xs p-1 h-auto">
                          <ExternalLink className="h-3 w-3" />
                        </Button>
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
                      <TableHead className="bg-card2">Transaction / Time</TableHead>
                      <TableHead className="bg-card2 text-right">Amount / Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orderHistory.map((item, index) => (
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
                              <div className="flex items-center gap-1 mt-0.5">
                                <Badge
                                  variant={item.type === 'transfer_in' ? 'default' : item.type === 'swap' ? 'secondary' : 'destructive'}
                                  className="text-[10px] px-1.5 py-0 h-4"
                                >
                                  {item.type.replace('_', ' ').toUpperCase()}
                                </Badge>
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
                              <span className="text-sm font-medium">{item.amount}</span>
                              <Badge variant={item.status === 'completed' ? 'default' : 'secondary'} className="text-[10px] px-1.5 py-0">
                                {item.status}
                              </Badge>
                            </div>
                            <div className="flex gap-1 text-[9px]">
                              <div className="rounded border px-1 py-0.5">
                                <span className="text-muted-foreground">Price:</span> {item.price}
                              </div>
                              <Button variant="ghost" size="sm" className="text-[10px] px-1 py-0 h-4">
                                <ExternalLink className="h-3 w-3" />
                              </Button>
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
              {orderHistory.map((item, index) => (
                <div key={index} className="bg-card3 rounded-lg p-4 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={getCoinIcon(item.asset)}
                        alt={`${item.asset} logo`}
                        className="h-8 w-8 rounded-full"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'
                        }}
                      />
                      <div>
                        <div className="font-medium text-white text-base">{item.asset}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {new Date(item.timestamp).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge
                        variant={item.type === 'transfer_in' ? 'default' : item.type === 'swap' ? 'secondary' : 'destructive'}
                        className="text-xs"
                      >
                        {item.type.replace('_', ' ').toUpperCase()}
                      </Badge>
                      <Badge variant={item.status === 'completed' ? 'default' : 'secondary'} className="text-xs">
                        {item.status}
                      </Badge>
                    </div>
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

                  <div className="flex justify-end">
                    <Button variant="ghost" size="sm" className="text-xs p-2 h-auto">
                      <ExternalLink className="h-3 w-3 mr-1" />
                      View
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            )}
          </>
      )}
    </TabContainer>
  )
}