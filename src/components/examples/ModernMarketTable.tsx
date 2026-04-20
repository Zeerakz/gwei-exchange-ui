"use client"

/**
 * Modern Market Table Example
 * Demonstrates React Query + MobX integration
 *
 * SEPARATION OF CONCERNS:
 * - React Query: Fetches and caches data from API
 * - MobX: Manages UI state (filters, sorting, favorites)
 * - Component: Renders UI and handles user interactions
 */

import { observer } from 'mobx-react-lite'
import { useTokensMarket } from '@/hooks/api/useMarketData'
import { modernMarketStore, type FilterType, type SortField } from '@/stores/modernMarketStore'
import { useWebSocket } from '@/lib/api/websocket'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/providers/query-provider'
import { normalizeTokensMarketData } from '@/lib/api/normalizers'
import type { TokenMarketData, SortOrder } from '@/lib/api/types'

/**
 * Market Table Component
 * This is a CLIENT COMPONENT because it uses:
 * - React Query hooks
 * - MobX observer
 * - Event handlers
 */
const ModernMarketTable = observer(() => {
  const queryClient = useQueryClient()

  // ============================================================================
  // Data Fetching (React Query)
  // ============================================================================

  const {
    data,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useTokensMarket(
    {
      limit: 100, // Fetch more than needed for client-side filtering
    },
    {
      staleTime: 5 * 1000, // Consider data stale after 5s
      refetchInterval: 5 * 1000, // Auto-refetch every 5s (like Uniswap)
    }
  )

  // ============================================================================
  // Real-time Updates (WebSocket) - Optional
  // ============================================================================

  // WebSocket disabled until backend implements /ws endpoint
  // Currently using 5s polling which provides near real-time updates
  const { isConnected } = useWebSocket({
    enabled: false, // TODO: Enable when backend /ws endpoint is ready
    onSwap: () => {
      // Invalidate market data when new swap occurs
      queryClient.invalidateQueries({ queryKey: queryKeys.tokens.all })
    },
    onError: (error) => {
      // Silently log WebSocket errors, don't break the app
      if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
        console.warn('[WebSocket Error]', error)
      }
    },
  })

  // ============================================================================
  // Client-side Processing (MobX)
  // ============================================================================

  // Extract and normalize tokens array from API response
  // API returns: { success, data: { tokens: [...], metadata }, pagination }
  // Note: API returns price/volume as strings, we normalize to numbers
  // Don't filter zero-volume - Monad testnet may have all zeros
  const rawTokens = data?.data?.tokens || []
  const normalizedTokens = normalizeTokensMarketData(rawTokens, false)

  // Process data through MobX store (filtering, sorting)
  const processedData = modernMarketStore.processData(normalizedTokens)
  const paginatedData = modernMarketStore.getPaginatedData(processedData)
  const totalPages = modernMarketStore.getTotalPages(processedData)
  const stats = modernMarketStore.getStats(normalizedTokens)

  // ============================================================================
  // Render
  // ============================================================================

  if (error) {
    return (
      <div className="p-4 border border-red-500 rounded">
        <h3 className="text-red-500 font-bold">Error loading market data</h3>
        <p>{error.message}</p>
        <button
          onClick={() => refetch()}
          className="mt-2 px-4 py-2 bg-blue-500 text-white rounded"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header with Stats */}
      <Header
        stats={stats}
        isConnected={isConnected}
        isLoading={isLoading || isFetching}
      />

      {/* Filters Bar */}
      <FiltersBar
        selectedFilter={modernMarketStore.selectedFilter}
        searchQuery={modernMarketStore.searchQuery}
        onFilterChange={(f: FilterType) => modernMarketStore.setFilter(f)}
        onSearchChange={(q: string) => modernMarketStore.setSearch(q)}
        onReset={() => modernMarketStore.reset()}
      />

      {/* View Mode Toggle */}
      <ViewToggle
        mode={modernMarketStore.viewMode}
        onChange={(m: 'table' | 'grid') => modernMarketStore.setViewMode(m)}
      />

      {/* Table */}
      {isLoading ? (
        <TableSkeleton />
      ) : modernMarketStore.viewMode === 'table' ? (
        <Table
          data={paginatedData}
          sortField={modernMarketStore.sortField}
          sortOrder={modernMarketStore.sortOrder}
          onSort={(field: SortField) => modernMarketStore.setSorting(field)}
          onFavorite={(symbol: string) => modernMarketStore.toggleFavorite(symbol)}
          isFavorite={(symbol: string) => modernMarketStore.isFavorite(symbol)}
        />
      ) : (
        <Grid
          data={paginatedData}
          onFavorite={(symbol: string) => modernMarketStore.toggleFavorite(symbol)}
          isFavorite={(symbol: string) => modernMarketStore.isFavorite(symbol)}
        />
      )}

      {/* Pagination */}
      <Pagination
        currentPage={modernMarketStore.currentPage}
        totalPages={totalPages}
        onPageChange={(p: number) => modernMarketStore.setPage(p)}
      />
    </div>
  )
})

export default ModernMarketTable

// ============================================================================
// Sub-components (You would create these separately)
// ============================================================================

interface HeaderProps {
  stats: {
    total: number
    gainers: number
    losers: number
    totalVolume: number
  }
  isConnected: boolean
  isLoading: boolean
}

function Header({ stats, isConnected, isLoading }: HeaderProps) {
  return (
    <div className="flex items-center justify-between p-4 bg-card rounded-lg">
      <div>
        <h2 className="text-2xl font-bold">Market Overview</h2>
        <div className="flex gap-4 mt-2 text-sm text-muted-foreground">
          <span>Total: {stats.total}</span>
          <span className="text-green-500">Gainers: {stats.gainers}</span>
          <span className="text-red-500">Losers: {stats.losers}</span>
          <span>Volume: ${(stats.totalVolume / 1e6).toFixed(2)}M</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {isLoading && <span className="text-sm">Updating...</span>}
        <div
          className={`w-2 h-2 rounded-full ${
            isConnected ? 'bg-green-500' : 'bg-red-500'
          }`}
        />
        <span className="text-sm">
          {isConnected ? 'Live' : 'Disconnected'}
        </span>
      </div>
    </div>
  )
}

interface FiltersBarProps {
  selectedFilter: FilterType
  searchQuery: string
  onFilterChange: (filter: FilterType) => void
  onSearchChange: (query: string) => void
  onReset: () => void
}

function FiltersBar({ selectedFilter, searchQuery, onFilterChange, onSearchChange, onReset }: FiltersBarProps) {
  return (
    <div className="flex items-center gap-4 p-4 bg-card rounded-lg">
      <input
        type="text"
        placeholder="Search tokens..."
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        className="px-3 py-2 border rounded"
      />
      <select
        value={selectedFilter}
        onChange={(e) => onFilterChange(e.target.value as FilterType)}
        className="px-3 py-2 border rounded"
      >
        <option value="all">All</option>
        <option value="trending">Trending</option>
        <option value="gainers">Top Gainers</option>
        <option value="losers">Top Losers</option>
        <option value="new">New Listings</option>
      </select>
      <button
        onClick={onReset}
        className="px-4 py-2 bg-gray-500 text-white rounded"
      >
        Reset
      </button>
    </div>
  )
}

interface ViewToggleProps {
  mode: 'table' | 'grid'
  onChange: (mode: 'table' | 'grid') => void
}

function ViewToggle({ mode, onChange }: ViewToggleProps) {
  return (
    <div className="flex gap-2">
      <button
        onClick={() => onChange('table')}
        className={`px-4 py-2 rounded ${mode === 'table' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
      >
        Table
      </button>
      <button
        onClick={() => onChange('grid')}
        className={`px-4 py-2 rounded ${mode === 'grid' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
      >
        Grid
      </button>
    </div>
  )
}

interface TableProps {
  data: TokenMarketData[]
  sortField: SortField
  sortOrder: SortOrder
  onSort: (field: SortField) => void
  onFavorite: (symbol: string) => void
  isFavorite: (symbol: string) => boolean
}

function Table({ data, sortField, sortOrder, onSort, onFavorite, isFavorite }: TableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b">
            <th className="p-2 text-left">Favorite</th>
            <th className="p-2 text-left">Logo</th>
            <th
              className="p-2 text-left cursor-pointer"
              onClick={() => onSort('symbol')}
            >
              Token {sortField === 'symbol' && (sortOrder === 'asc' ? '↑' : '↓')}
            </th>
            <th className="p-2 text-left">Type</th>
            <th
              className="p-2 text-right cursor-pointer"
              onClick={() => onSort('price')}
            >
              Price {sortField === 'price' && (sortOrder === 'asc' ? '↑' : '↓')}
            </th>
            <th
              className="p-2 text-right cursor-pointer"
              onClick={() => onSort('priceChange24h')}
            >
              24h % {sortField === 'priceChange24h' && (sortOrder === 'asc' ? '↑' : '↓')}
            </th>
            <th
              className="p-2 text-right cursor-pointer"
              onClick={() => onSort('volume24h')}
            >
              Volume {sortField === 'volume24h' && (sortOrder === 'asc' ? '↑' : '↓')}
            </th>
            <th
              className="p-2 text-right cursor-pointer"
              onClick={() => onSort('volumeChange24h')}
            >
              Vol 24h % {sortField === 'volumeChange24h' && (sortOrder === 'asc' ? '↑' : '↓')}
            </th>
            <th
              className="p-2 text-right cursor-pointer"
              onClick={() => onSort('liquidity')}
            >
              Liquidity {sortField === 'liquidity' && (sortOrder === 'asc' ? '↑' : '↓')}
            </th>
            <th
              className="p-2 text-right cursor-pointer"
              onClick={() => onSort('swaps')}
            >
              Swaps {sortField === 'swaps' && (sortOrder === 'asc' ? '↑' : '↓')}
            </th>
            <th className="p-2 text-center">Security</th>
          </tr>
        </thead>
        <tbody>
          {data.map((token) => (
            <tr key={token.id} className="border-b hover:bg-gray-50">
              <td className="p-2">
                <button onClick={() => onFavorite(token.symbol)}>
                  {isFavorite(token.symbol) ? '⭐' : '☆'}
                </button>
              </td>
              <td className="p-2">
                {token.logo ? (
                  <img src={token.logo} alt={token.symbol} className="w-6 h-6 rounded-full" />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs">
                    {token.symbol.charAt(0)}
                  </div>
                )}
              </td>
              <td className="p-2">
                <div>
                  <div className="font-medium">{token.symbol}</div>
                  <div className="text-xs text-gray-500">{token.name}</div>
                </div>
              </td>
              <td className="p-2">
                <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                  {token.type}
                </span>
              </td>
              <td className="p-2 text-right font-mono">${(token.price ?? 0).toFixed(6)}</td>
              <td
                className={`p-2 text-right font-medium ${
                  (token.priceChange24h ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'
                }`}
              >
                {(token.priceChange24h ?? 0) > 0 ? '+' : ''}{(token.priceChange24h ?? 0).toFixed(2)}%
              </td>
              <td className="p-2 text-right font-mono">
                ${((token.volume24h ?? 0) / 1e18).toFixed(2)}
              </td>
              <td
                className={`p-2 text-right ${
                  (token.volumeChange24h ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'
                }`}
              >
                {(token.volumeChange24h ?? 0) > 0 ? '+' : ''}{(token.volumeChange24h ?? 0).toFixed(2)}%
              </td>
              <td className="p-2 text-right font-mono">
                {token.liquidity ? `$${(token.liquidity / 1e18).toFixed(2)}` : '-'}
              </td>
              <td className="p-2 text-right">{token.swaps}</td>
              <td className="p-2 text-center">
                {token.security ? (
                  <span className={`text-xs px-2 py-1 rounded ${
                    token.security >= 80 ? 'bg-green-100 text-green-700' :
                    token.security >= 60 ? 'bg-yellow-100 text-yellow-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {token.security}
                  </span>
                ) : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface GridProps {
  data: TokenMarketData[]
  onFavorite: (symbol: string) => void
  isFavorite: (symbol: string) => boolean
}

function Grid({ data, onFavorite, isFavorite }: GridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {data.map((token) => (
        <div key={token.id} className="p-4 border rounded-lg hover:shadow-lg transition-shadow">
          {/* Header */}
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              {token.logo ? (
                <img src={token.logo} alt={token.symbol} className="w-10 h-10 rounded-full" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold">
                  {token.symbol.charAt(0)}
                </div>
              )}
              <div>
                <h3 className="font-bold text-lg">{token.symbol}</h3>
                <p className="text-xs text-gray-500">{token.name}</p>
              </div>
            </div>
            <button onClick={() => onFavorite(token.symbol)} className="text-xl">
              {isFavorite(token.symbol) ? '⭐' : '☆'}
            </button>
          </div>

          {/* Type Badge */}
          <div className="mb-3">
            <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
              {token.type}
            </span>
          </div>

          {/* Price */}
          <div className="mb-2">
            <p className="text-2xl font-bold font-mono">${(token.price ?? 0).toFixed(6)}</p>
            <p
              className={`text-sm font-medium ${
                (token.priceChange24h ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'
              }`}
            >
              {(token.priceChange24h ?? 0) > 0 ? '+' : ''}{(token.priceChange24h ?? 0).toFixed(2)}% (24h)
            </p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t">
            <div>
              <p className="text-xs text-gray-500">Volume 24h</p>
              <p className="text-sm font-mono">${((token.volume24h ?? 0) / 1e18).toFixed(2)}</p>
              <p className={`text-xs ${(token.volumeChange24h ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {(token.volumeChange24h ?? 0) > 0 ? '+' : ''}{(token.volumeChange24h ?? 0).toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Swaps</p>
              <p className="text-sm font-medium">{token.swaps}</p>
            </div>
            {token.liquidity && (
              <div className="col-span-2">
                <p className="text-xs text-gray-500">Liquidity</p>
                <p className="text-sm font-mono">${(token.liquidity / 1e18).toFixed(2)}</p>
              </div>
            )}
            {token.security && (
              <div className="col-span-2">
                <p className="text-xs text-gray-500">Security Score</p>
                <span className={`text-xs px-2 py-1 rounded inline-block ${
                  token.security >= 80 ? 'bg-green-100 text-green-700' :
                  token.security >= 60 ? 'bg-yellow-100 text-yellow-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {token.security}/100
                </span>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  return (
    <div className="flex items-center justify-center gap-2">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="px-4 py-2 bg-blue-500 text-white rounded disabled:bg-gray-300"
      >
        Previous
      </button>
      <span>
        Page {currentPage} of {totalPages}
      </span>
      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="px-4 py-2 bg-blue-500 text-white rounded disabled:bg-gray-300"
      >
        Next
      </button>
    </div>
  )
}

function TableSkeleton() {
  return (
    <div className="space-y-2">
      {[...Array(10)].map((_, i) => (
        <div key={i} className="h-12 bg-gray-200 rounded animate-pulse" />
      ))}
    </div>
  )
}
