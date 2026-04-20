"use client"

import { useEffect, useState } from "react"
import { balancesPositionsStore } from "@/stores/balancesPositionsStore"
import { observer } from "mobx-react-lite"
import { Button } from "@/components/ui/button"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import LoginRequired from "@/components/LoginRequired"
import { useWallets } from "@/providers/wallet-provider"
import { Grid3X3, List } from "lucide-react"

// Import all split components
import {
  BalancesTab,
  PositionsTab,
  LendingTab,
  OrderHistoryTab,
  OpenOrdersTab,
  FillHistoryTab,
  PositionHistoryTab
} from "@/components/BalancesPositions/index"

type ViewMode = "table" | "card"

export default observer(function BalancesPositions() {
  const store = balancesPositionsStore
  const { state } = useWallets()
  const [viewMode, setViewMode] = useState<ViewMode>("table")
  const [selectedRow, setSelectedRow] = useState<number | null>(null)

  // Handler for updating selected row
  const handleSelectRow = (index: number | null) => {
    setSelectedRow(index)
    store.setSelectedRow(index)
  }

  useEffect(() => {
    // Get user's wallet address if available
    const userAddress = state.selectedAccount?.address
    store.loadData(userAddress)
  }, [state.selectedAccount?.address])

  if (store.isLoading) {
    return (
      <div className="rounded-lg bg-card2 p-2 sm:p-4">
        <div className="mb-4">
          <Skeleton className="h-8 w-48" />
        </div>
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg bg-card2">
      <Tabs defaultValue="balances">
        <div className="text-xs md:mb-4 md:text-sm">
          <div className="flex items-center justify-between py-2">
            <ScrollArea className="flex-1 md:w-auto">
              <TabsList className="flex w-max bg-card2">
                <TabsTrigger value="balances">Balances</TabsTrigger>
                <TabsTrigger value="positions">Positions</TabsTrigger>
                <TabsTrigger value="lending">Lending</TabsTrigger>
                <TabsTrigger value="orders">Open Orders</TabsTrigger>
                <TabsTrigger value="history">Fill History</TabsTrigger>
                <TabsTrigger value="orderHistory">Order History</TabsTrigger>
                <TabsTrigger value="positionHistory">Position History</TabsTrigger>
              </TabsList>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 ml-4 bg-card3 rounded-lg md:p-1">
              <Button
                variant={viewMode === "table" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("table")}
                className="p-0 h-8 w-8"
              >
                <List className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "card" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("card")}
                className="p-0 h-8 w-8"
              >
                <Grid3X3 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Balances Tab - Using Permit2 */}
        <TabsContent value="balances" className="mt-0 border-0 p-0">
          <LoginRequired>
            <ScrollArea className="h-[calc(100vh-280px)] md:h-[calc(100vh-320px)]">
              <BalancesTab
                viewMode={viewMode}
                selectedRow={selectedRow}
                onSelectRow={handleSelectRow}
              />
            </ScrollArea>
          </LoginRequired>
        </TabsContent>

        {/* Positions Tab */}
        <TabsContent value="positions" className="mt-0 border-0 p-0">
          <LoginRequired>
            <ScrollArea className="h-[calc(100vh-280px)] md:h-[calc(100vh-320px)]">
              <PositionsTab viewMode={viewMode} />
            </ScrollArea>
          </LoginRequired>
        </TabsContent>

        {/* Lending Tab */}
        <TabsContent value="lending" className="mt-0 border-0 p-0">
          <LoginRequired>
            <ScrollArea className="h-[calc(100vh-280px)] md:h-[calc(100vh-320px)]">
              <LendingTab viewMode={viewMode} />
            </ScrollArea>
          </LoginRequired>
        </TabsContent>

        {/* Open Orders Tab */}
        <TabsContent value="orders" className="mt-0 border-0 p-0">
          <LoginRequired>
            <ScrollArea className="h-[calc(100vh-280px)] md:h-[calc(100vh-320px)]">
              <OpenOrdersTab viewMode={viewMode} />
            </ScrollArea>
          </LoginRequired>
        </TabsContent>

        {/* Fill History Tab */}
        <TabsContent value="history" className="mt-0 border-0 p-0">
          <LoginRequired>
            <ScrollArea className="h-[calc(100vh-280px)] md:h-[calc(100vh-320px)]">
              <FillHistoryTab viewMode={viewMode} />
            </ScrollArea>
          </LoginRequired>
        </TabsContent>

        {/* Order History Tab - Using Permit2 */}
        <TabsContent value="orderHistory" className="mt-0 border-0 p-0">
          <LoginRequired>
            <ScrollArea className="h-[calc(100vh-280px)] md:h-[calc(100vh-320px)]">
              <OrderHistoryTab viewMode={viewMode} />
            </ScrollArea>
          </LoginRequired>
        </TabsContent>

        {/* Position History Tab */}
        <TabsContent value="positionHistory" className="mt-0 border-0 p-0">
          <LoginRequired>
            <ScrollArea className="h-[calc(100vh-280px)] md:h-[calc(100vh-320px)]">
              <PositionHistoryTab viewMode={viewMode} />
            </ScrollArea>
          </LoginRequired>
        </TabsContent>
      </Tabs>
    </div>
  )
})