"use client"

import { useMemo, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, Star } from "lucide-react"
import { getCoinIcon } from "@/utils/portfolioData"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"

export type Crypto = {
  name: string
  symbol: string
  address?: string // Token address — used for navigation when server search returns tokens not in top 100
  price?: string
  change24h?: string
  volume24h?: string
  marketCap?: string
  apr?: string
  tvl?: string
  supplyAPY?: string
  borrowAPY?: string
  available?: string
  utilization?: string
  category?: string
  image?: string
}

interface ColumnConfig {
  header: string
  accessor: keyof Omit<Crypto, "category" | "image">
  isNumeric?: boolean
  format?: (value: any) => string
}

interface Props {
  data: Crypto[]
  columns?: ColumnConfig[]
  mobileColumns?: ColumnConfig[]
  onRowClick?: (row: Crypto) => void
  category?: string
  favorites?: Set<string>
  toggleFavorite?: (coinId: string) => void
  showFavoritesOnly?: boolean
  toggleShowFavoritesOnly?: () => void
}

export function CryptoTable({ data, columns: customColumns, onRowClick, category = "spot", favorites: externalFavorites, toggleFavorite: externalToggleFavorite, showFavoritesOnly, toggleShowFavoritesOnly }: Props) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [localFavorites, setLocalFavorites] = useState<Record<string, boolean>>({})
  const router = useRouter()

  // Use external favorites if provided, otherwise use local state
  const favorites = externalFavorites || new Set(Object.keys(localFavorites).filter(k => localFavorites[k]))

  const toggleFavorite = useCallback((coinId: string) => {
    if (externalToggleFavorite) {
      externalToggleFavorite(coinId)
    } else {
      // Extract symbol from coinId for local state
      const symbol = coinId.split('-').pop() || coinId
      setLocalFavorites((prev) => ({
        ...prev,
        [symbol]: !prev[symbol],
      }))
    }
  }, [externalToggleFavorite])

  const handleRowClick = useCallback(
    (row: Crypto) => {
      if (onRowClick) {
        onRowClick(row)
      }
    },
    [onRowClick]
  )

  // Desktop columns (lebih lengkap)
  const desktopColumns = useMemo<ColumnDef<Crypto>[]>(
    () => [
      {
        id: "favorite",
        header: () => (
          <div className="flex items-center">
            {toggleShowFavoritesOnly && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  toggleShowFavoritesOnly()
                }}
                className={`p-1 rounded transition-colors ${
                  showFavoritesOnly
                    ? 'text-yellow-400'
                    : 'text-gray-400 hover:text-yellow-400'
                }`}
                title={showFavoritesOnly ? "Show all" : "Show favorites only"}
              >
                <Star className={`h-4 w-4 ${showFavoritesOnly ? 'fill-yellow-400' : ''}`} />
              </button>
            )}
          </div>
        ),
        cell: ({ row }) => {
          const coinId = `${category}-${row.original.symbol}`
        const favorited = favorites.has(coinId)
          return (
            <button
              onClick={(e) => {
                e.stopPropagation()
                toggleFavorite(`${category}-${row.original.symbol}`)
              }}
              className="text-gray-400 hover:text-yellow-400 transition -me-5"
            >
              <Star
                className={`h-5 w-5 ${favorited ? "text-yellow-400 fill-yellow-400" : "fill-transparent"
                  } stroke-current`}
              />
            </button>
          )
        },
      },
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => {
          const { name, symbol, image } = row.original

          return (
            <div className="flex items-center space-x-3">
              <img
                src={image || getCoinIcon(symbol)}
                alt={name}
                className="h-8 w-8 rounded-full"
                onError={(e) => {
                  const target = e.target as HTMLImageElement
                  target.src = getCoinIcon(symbol)
                }}
              />

              <div className="flex flex-col">
                <span className="font-medium">{name}</span>
                <span className="text-xs text-muted-foreground uppercase tracking-wide">
                  {symbol}
                </span>
              </div>
            </div>
          )
        },
      },
      ...(customColumns?.map((col) => ({
        accessorKey: col.accessor,
        header: col.header,
        cell: (info: { getValue: () => any }) => {
          const value = info.getValue()
          if (value === undefined || value === null) return null
          return col.format ? col.format(value) : String(value)
        },
      })) || []),
    ],
    [customColumns, favorites, toggleFavorite, showFavoritesOnly, toggleShowFavoritesOnly, category]
  )

  const mobileColumns = useMemo<ColumnDef<Crypto>[]>(() => {
    const baseColumns: ColumnDef<Crypto>[] = [
      {
        id: "favorite",
        header: () => (
          <div className="flex items-center">
            {toggleShowFavoritesOnly && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  toggleShowFavoritesOnly()
                }}
                className={`p-1 rounded transition-colors ${
                  showFavoritesOnly
                    ? 'text-yellow-400'
                    : 'text-gray-400 hover:text-yellow-400'
                }`}
                title={showFavoritesOnly ? "Show all" : "Show favorites only"}
              >
                <Star className={`h-3 w-3 ${showFavoritesOnly ? 'fill-yellow-400' : ''}`} />
              </button>
            )}
          </div>
        ),
        cell: ({ row }) => {
          const coinId = `${category}-${row.original.symbol}`
        const favorited = favorites.has(coinId)
          return (
            <button
              onClick={(e) => {
                e.stopPropagation()
                toggleFavorite(`${category}-${row.original.symbol}`)
              }}
              className="text-gray-400 hover:text-yellow-400 transition"
            >
              <Star
                className={`h-4 w-4 ${favorited ? "text-yellow-400 fill-yellow-400" : "fill-transparent"} stroke-current`}
              />
            </button>
          )
        },
      },
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => {
          const { name, symbol, image } = row.original
          return (
            <div className="flex items-center space-x-2">
              <img
                src={image || getCoinIcon(symbol)}
                alt={name}
                className="h-6 w-6 rounded-full"
                onError={(e) => {
                  const target = e.target as HTMLImageElement
                  target.src = getCoinIcon(symbol)
                }}
              />
              <div className="flex flex-col">
                <span className="font-medium text-sm">{symbol}</span>
                <span className="text-xs text-muted-foreground uppercase tracking-wide">
                  {name}
                </span>
              </div>
            </div>
          )
        },
      },
    ]

    if (category === "spot") {
      return [
        ...baseColumns,
        {
          accessorKey: "price",
          header: "Price",
          cell: (info) => {
            const val = info.getValue()
            return val ? <span className="text-sm">{String(val)}</span> : null
          },
        },
        {
          accessorKey: "change24h",
          header: "24h",
          cell: (info) => {
            const val = info.getValue()
            const num = parseFloat(String(val))
            return (
              <span className={`text-sm ${num >= 0 ? "text-green-600" : "text-red-600"}`}>
                {String(val)}%
              </span>
            )
          },
        },
      ]
    }

    if (category === "lending") {
      return [
        ...baseColumns,
        {
          id: "apy",
          header: "APY (S/B)",
          cell: ({ row }) => {
            const supply = row.original.supplyAPY ?? "-"
            const borrow = row.original.borrowAPY ?? "-"
            return (
              <div className="flex flex-col text-sm leading-tight">
                <span className="text-green-600 font-medium">S: {supply}</span>
                <span className="text-red-500 font-medium">B: {borrow}</span>
              </div>
            )
          },
        },
        {
          accessorKey: "available",
          header: "Available",
          cell: (info) => {
            const val = info.getValue()
            return (
              <span className="text-sm font-medium text-muted-foreground">
                {val ? String(val) : "-"}
              </span>
            )
          },
        },
      ]
    }


    if (category === "pool") {
      return [
        ...baseColumns,
        {
          accessorKey: "apr",
          header: "APR",
          cell: (info) => <span className="text-sm">{String(info.getValue() ?? "-")}</span>,
        },
        {
          accessorKey: "tvl",
          header: "TVL",
          cell: (info) => <span className="text-sm">{String(info.getValue() ?? "-")}</span>,
        },
      ]
    }

    return baseColumns
  }, [favorites, toggleFavorite, category, showFavoritesOnly, toggleShowFavoritesOnly])



  // Buat table desktop dan mobile
  const desktopTable = useReactTable<Crypto>({
    data,
    columns: desktopColumns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const mobileTable = useReactTable<Crypto>({
    data,
    columns: mobileColumns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const handleRowClickMobile = useCallback(
    (row: Crypto) => {
      if (onRowClick) onRowClick(row)
    },
    [onRowClick]
  )

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden md:block">
        <ScrollArea className="rounded-md border h-96">
          <Table>
            <TableHeader className="sticky top-0 bg-card2 z-10">
              {desktopTable.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {group.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className="cursor-pointer select-none"
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                      {header.column.getIsSorted() === "asc" && (
                        <ArrowUp className="ml-1 inline h-4 w-4" />
                      )}
                      {header.column.getIsSorted() === "desc" && (
                        <ArrowDown className="ml-1 inline h-4 w-4" />
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {desktopTable.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={() => handleRowClick(row.original)}
                  className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <ScrollBar orientation="vertical" />
        </ScrollArea>
      </div>

      {/* Mobile Table (Padat) */}
      <div className="block md:hidden">
        <ScrollArea className="rounded-md border h-[70vh]">
          <Table className="text-xs">
            <TableHeader className="sticky top-0 bg-card2 z-10">
              {mobileTable.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {group.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className="cursor-pointer select-none p-1"
                      style={{ padding: "0.25rem 0.5rem" }}
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                      {header.column.getIsSorted() === "asc" && (
                        <ArrowUp className="ml-1 inline h-3 w-3" />
                      )}
                      {header.column.getIsSorted() === "desc" && (
                        <ArrowDown className="ml-1 inline h-3 w-3" />
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {mobileTable.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={() => handleRowClickMobile(row.original)}
                  className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  style={{ padding: "0.25rem 0.5rem" }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className="p-1"
                      style={{ padding: "0.25rem 0.5rem" }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <ScrollBar orientation="vertical" />
        </ScrollArea>
      </div>
    </>
  )
}
