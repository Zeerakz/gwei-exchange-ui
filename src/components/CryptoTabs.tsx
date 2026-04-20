"use client"

import { useEffect, useMemo, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { observer } from "mobx-react-lite"
import { useStore } from "@/stores/storeProvider"
import { Star } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { CryptoTable, type Crypto } from "./CryptoTable"
import { getCoinIcon } from "@/utils/portfolioData"
import { useTokensMarket, useTokenSearch } from "@/hooks/api/useMarketData"
import { normalizeTokensMarketData } from "@/lib/api/normalizers"

type TableData = {
  name: string
  symbol: string
  address?: string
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
  category: string
  image?: string
}

interface CryptoTabsProps {
  defaultTab?: string
  favorites?: Set<string>
  toggleFavorite?: (coinId: string) => void
  showFavoritesOnly?: boolean
  toggleShowFavoritesOnly?: () => void
  onSelect?: () => void // Callback when a coin is selected
}

const CryptoTabs = observer(({
  defaultTab = "spot",
  favorites = new Set(),
  toggleFavorite,
  showFavoritesOnly = false,
  toggleShowFavoritesOnly,
  onSelect
}: CryptoTabsProps) => {
  const router = useRouter()
  const { marketStore, poolStore, lendingStore } = useStore()
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState(defaultTab)
  const [error, setError] = useState<string | null>(null)

  // Use React Query for market data
  const { data: marketDataResponse, isLoading: isMarketLoading } = useTokensMarket(
    { limit: 100 },
    { enabled: activeTab === 'spot' || defaultTab === 'spot' }
  )

  // Server-side search: finds any of 6016+ tokens (only for spot tab)
  const isSpotServerSearching = activeTab === 'spot' && search.trim().length >= 2
  const { data: serverSearchData, isLoading: isServerSearchLoading } = useTokenSearch(
    isSpotServerSearching ? search : ''
  )

  const marketData = useMemo(() => {
    if (!marketDataResponse?.data?.tokens) return []
    return normalizeTokensMarketData(marketDataResponse.data.tokens)
  }, [marketDataResponse])

  // Update activeTab when defaultTab changes
  useEffect(() => {
    setActiveTab(defaultTab)
  }, [defaultTab])

  // Sync React Query data to marketStore for spot tab
  useEffect(() => {
    if (marketData && activeTab === 'spot') {
      marketStore.setMarketData(marketData)
    }
  }, [marketData, activeTab, marketStore])

  // Fetch lending data based on active tab
  useEffect(() => {
    const fetchData = async () => {
      setError(null)
      try {
        if (activeTab === "lending" && typeof lendingStore.fetchLendingData === 'function') {
          await lendingStore.fetchLendingData()
        }
      } catch (err) {
        console.error(`Error fetching ${activeTab} data:`, err)
        setError(`Failed to load ${activeTab} data. Please try again later.`)
      }
    }
    fetchData()
  }, [activeTab, lendingStore])

  // Format data based on active tab
  const tableData = useMemo<TableData[]>(() => {
    if (activeTab === 'spot' && isSpotServerSearching && isServerSearchLoading) return []
    if (activeTab === 'spot' && !isSpotServerSearching && isMarketLoading) return []

    switch (activeTab) {
      case "spot": {
        // Server search active: show all matching tokens from backend (6016+)
        if (isSpotServerSearching) {
          const serverTokens = normalizeTokensMarketData(serverSearchData?.data?.tokens || [])
          return serverTokens.map((item) => ({
            name: item.name,
            symbol: item.symbol,
            address: item.address,
            price: (typeof item.price === 'number' && item.price > 0)
              ? `$${item.price.toFixed(6)}`
              : '-',
            change24h: (typeof item.priceChange24h === 'number')
              ? `${item.priceChange24h > 0 ? '+' : ''}${item.priceChange24h.toFixed(2)}%`
              : '-',
            volume24h: (typeof item.volume24h === 'number' && item.volume24h > 0)
              ? `$${(item.volume24h / 1e6).toFixed(2)}M`
              : '-',
            marketCap: (typeof item.marketCap === 'number' && item.marketCap > 0)
              ? `$${(item.marketCap / 1e9).toFixed(2)}B`
              : '-',
            category: 'spot',
            image: item.logo || getCoinIcon(item.symbol)
          }))
        }
        // Default: top 100 from marketStore (WebSocket-updated)
        return marketStore.marketData.map((item) => ({
          name: item.name,
          symbol: item.symbol,
          address: item.address,
          price: (typeof item.price === 'number' && item.price > 0)
            ? `$${item.price.toFixed(6)}`
            : '-',
          change24h: (typeof item.priceChange24h === 'number')
            ? `${item.priceChange24h > 0 ? '+' : ''}${item.priceChange24h.toFixed(2)}%`
            : '-',
          volume24h: (typeof item.volume24h === 'number' && item.volume24h > 0)
            ? `$${(item.volume24h / 1e6).toFixed(2)}M`
            : '-',
          marketCap: (typeof item.marketCap === 'number' && item.marketCap > 0)
            ? `$${(item.marketCap / 1e9).toFixed(2)}B`
            : '-',
          category: 'spot',
          image: item.logo || getCoinIcon(item.symbol)
        }))
      }

      case "pool":
        return poolStore.pools.map((pool) => ({
          name: pool.pool,
          symbol: pool.pool.split('/').join(' / '),
          category: 'pool',
          apr: pool.apr,
          tvl: pool.totalSupply || '0',
          image: getCoinIcon(pool.pool)
        }))

      case "lending":
        return lendingStore.lendingData.map((item) => ({
          name: item.name,
          symbol: item.symbol,
          supplyAPY: item.supplyAPY,
          borrowAPY: item.borrowAPY,
          available: item.available,
          utilization: item.utilization,
          category: 'lending',
          image: getCoinIcon(item.symbol)
        }))

      default:
        return []
    }
  }, [activeTab, isMarketLoading, marketStore.marketData, poolStore.pools, lendingStore.lendingData])

  // Filter data based on search query
  const filteredData = useMemo(() => {
    let filtered = tableData

    // Client-side search only for non-spot tabs (lending/pool) or when query < 2 chars
    // Spot tab with >= 2 chars uses server search (tableData is already the server result)
    if (search.trim() && !isSpotServerSearching) {
      const searchTerm = search.toLowerCase().trim()
      filtered = filtered.filter(
        (item) =>
          item.name.toLowerCase().includes(searchTerm) ||
          item.symbol.toLowerCase().includes(searchTerm)
      )
    }

    // Apply favorites filter if enabled
    if (showFavoritesOnly) {
      filtered = filtered.filter(item => {
        const coinId = `${activeTab}-${item.symbol}`
        return favorites.has(coinId)
      })
    }

    // Sort to show favorites first
    filtered.sort((a, b) => {
      const aId = `${activeTab}-${a.symbol}`
      const bId = `${activeTab}-${b.symbol}`
      const aIsFavorite = favorites.has(aId)
      const bIsFavorite = favorites.has(bId)

      if (aIsFavorite && !bIsFavorite) return -1
      if (!aIsFavorite && bIsFavorite) return 1
      return 0
    })

    return filtered
  }, [tableData, search, isSpotServerSearching, showFavoritesOnly, favorites, activeTab])

  // Define columns based on active tab
  type ColumnConfig = { header: string; accessor: keyof Omit<Crypto, 'category' | 'image'> }
  const columns = useMemo<ColumnConfig[]>(() => {
    switch (activeTab) {
      case 'spot':
        return [
          { header: 'Price', accessor: 'price' },
          { header: '24h Change', accessor: 'change24h' },
          { header: '24h Volume', accessor: 'volume24h' },
          { header: 'Market Cap', accessor: 'marketCap' },
        ]
      case 'pool':
        return [
          { header: 'APR', accessor: 'apr' },
          { header: 'TVL', accessor: 'tvl' },
        ]
      case 'lending':
        return [
          { header: 'Supply APY', accessor: 'supplyAPY' },
          { header: 'Borrow APY', accessor: 'borrowAPY' },
          { header: 'Available', accessor: 'available' },
          { header: 'Utilization', accessor: 'utilization' },
        ]
      default:
        return []
    }
  }, [activeTab])

  const handleRowClick = useCallback((row: Crypto) => {
    // Close the popover/drawer first
    onSelect?.()

    if (activeTab === 'spot') {
      // row.address is set for both top-100 and server search results
      if (row.address) {
        router.push(`/spot?address=${row.address}`)
      } else {
        // Fallback: look up in marketStore (legacy path)
        const token = marketStore.marketData.find(t => t.symbol === row.symbol)
        router.push(`/spot?address=${token?.address ?? row.symbol.toLowerCase()}`)
      }
    } else if (activeTab === 'lending') {
      const lendingItem = lendingStore.lendingData.find(
        (item) => item.symbol.toLowerCase() === row.symbol.toLowerCase()
      )
      if (lendingItem?.address) {
        router.push(`/lend-market/${lendingItem.address}`)
      }
    } else if (activeTab === 'pool') {
      router.push(`/pool/${row.symbol.toLowerCase()}`)
    }
  }, [activeTab, router, marketStore.marketData, onSelect])

  // Memoize the table component
  const table = useMemo(() => (
    <CryptoTable
      data={filteredData}
      columns={columns}
      onRowClick={handleRowClick}
      category={activeTab}
      favorites={favorites}
      toggleFavorite={toggleFavorite}
    />
  ), [filteredData, handleRowClick, columns, activeTab, favorites, toggleFavorite])

  if (error) {
    return (
      <div className="rounded-md bg-red-50 p-4">
        <p className="text-red-700">{error}</p>
      </div>
    )
  }

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList>
        <TabsTrigger value="spot">Spot</TabsTrigger>
        <TabsTrigger value="lending">Lending</TabsTrigger>
        <TabsTrigger value="pool">Pool</TabsTrigger>
      </TabsList>

      <TabsContent value={activeTab}>
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Input
                placeholder={isSpotServerSearching ? 'Searching all tokens...' : 'Search coin...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full"
              />
              {isSpotServerSearching && isServerSearchLoading && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  Searching...
                </span>
              )}
            </div>
            {toggleShowFavoritesOnly && (
              <button
                onClick={toggleShowFavoritesOnly}
                className={`px-3 py-2 rounded-md border transition-colors ${
                  showFavoritesOnly
                    ? 'bg-yellow-500/10 border-yellow-500 text-yellow-500'
                    : 'border-border text-muted-foreground hover:text-foreground'
                }`}
                title={showFavoritesOnly ? "Show all" : "Show favorites only"}
              >
                <Star className={`h-4 w-4 ${showFavoritesOnly ? 'fill-yellow-500' : ''}`} />
              </button>
            )}
          </div>
          {table}
        </div>
      </TabsContent>
    </Tabs>
  )
})

export default CryptoTabs
