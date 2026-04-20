"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

// Sample crypto data
const cryptoData = [
  { name: "Bitcoin", symbol: "BTC", category: "spot" },
  { name: "Ethereum", symbol: "ETH", category: "spot" },
  { name: "Uniswap", symbol: "UNI", category: "pool" },
  { name: "Aave", symbol: "AAVE", category: "lending" },
  { name: "PancakeSwap", symbol: "CAKE", category: "pool" },
  { name: "Compound", symbol: "COMP", category: "lending" },
]

export default function DropdownModalCrypto() {
  const [search, setSearch] = useState("")
  const [tab, setTab] = useState("spot")

  const filtered = cryptoData.filter((coin) => {
    const matchSearch =
      coin.name.toLowerCase().includes(search.toLowerCase()) ||
      coin.symbol.toLowerCase().includes(search.toLowerCase())

    const matchTab = coin.category === tab

    return matchSearch && matchTab
  })

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Select Coin</Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Cryptocurrency List</DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="spot">Spot</TabsTrigger>
            <TabsTrigger value="pool">Pool</TabsTrigger>
            <TabsTrigger value="lending">Lending</TabsTrigger>
          </TabsList>

          <TabsContent value={tab}>
            <Input
              placeholder="Search coin..."
              className="mb-4"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Symbol</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((coin, index) => (
                  <TableRow key={index}>
                    <TableCell>{coin.name}</TableCell>
                    <TableCell>{coin.symbol}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
