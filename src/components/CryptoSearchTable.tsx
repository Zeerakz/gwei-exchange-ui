"use client"

import { useState } from "react"
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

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

// Full data
const fullData = [
  { name: "Bitcoin", symbol: "BTC", category: "spot" },
  { name: "Ethereum", symbol: "ETH", category: "spot" },
  { name: "Uniswap", symbol: "UNI", category: "pool" },
  { name: "Aave", symbol: "AAVE", category: "lending" },
  { name: "PancakeSwap", symbol: "CAKE", category: "pool" },
  { name: "Compound", symbol: "COMP", category: "lending" },
]

const columns: ColumnDef<(typeof fullData)[0]>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <button
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Name{" "}
        {column.getIsSorted() === "asc"
          ? "↑"
          : column.getIsSorted() === "desc"
            ? "↓"
            : ""}
      </button>
    ),
  },
  {
    accessorKey: "symbol",
    header: ({ column }) => (
      <button
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Symbol{" "}
        {column.getIsSorted() === "asc"
          ? "↑"
          : column.getIsSorted() === "desc"
            ? "↓"
            : ""}
      </button>
    ),
  },
]

export default function CryptoSearchTable() {
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState<"spot" | "pool" | "lending">(
    "spot"
  )

  // Filter by tab
  const filteredByTab = fullData.filter((coin) => coin.category === activeTab)

  const table = useReactTable({
    data: filteredByTab,
    columns,
    state: {
      globalFilter: search,
    },
    onGlobalFilterChange: setSearch,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: (row, columnId, value) => {
      const rowValue = row.getValue(columnId) as string
      return rowValue.toLowerCase().includes(value.toLowerCase())
    },
  })

  return (
    <div className="space-y-4">
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as typeof activeTab)}
      >
        <TabsList className="mb-2">
          <TabsTrigger value="spot">Spot</TabsTrigger>
          <TabsTrigger value="pool">Pool</TabsTrigger>
          <TabsTrigger value="lending">Lending</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab}>
          <Input
            placeholder="Search coin..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-4 w-full"
          />

          <div className="max-h-64 overflow-y-auto rounded-md border">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>

              <TableBody>
                {table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
