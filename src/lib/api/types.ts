/**
 * Type definitions for api.gwei.exchange API
 * Auto-generated from API documentation
 */

// ============================================================================
// Common Types
// ============================================================================

export type TimeFrame = '1h' | '24h' | '7d' | '30d' | 'all'
export type CandleInterval = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w'
export type SortOrder = 'asc' | 'desc'
export type SortBy = 'volume' | 'swaps' | 'price' | 'efficiency' | 'gasUsed' | 'priceChange' | 'volumeChange'

export interface PaginationParams {
  limit?: number // 1-100, default 50
  offset?: number // default 0
}

export interface SortParams {
  sortBy?: SortBy
  order?: SortOrder
}

// ============================================================================
// Price Feed & OHLCV
// ============================================================================

export interface RealtimePrice {
  pair: string
  price: number
  volume24h: number
  priceChange24h: number
  high24h: number
  low24h: number
  timestamp: number
}

export interface Candle {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

// Raw candle format from backend WebSocket (string values)
export interface RawCandle {
  timestamp: number
  open: string
  high: string
  low: string
  close: string
  volumeToken0?: string
  volumeToken1?: string
  trades?: number
}

export interface OHLCVParams {
  interval?: CandleInterval
  from?: number // Unix timestamp
  to?: number
  limit?: number
}

// Primary trading pair info
export interface PrimaryPair {
  pairAddress: string
  baseToken: string
  quoteToken: string
  pairSymbol: string
  dex: string
  volume24h: string
  liquidity: string | null
}

// Raw API response (as returned by api.gwei.exchange)
export interface TokenMarketDataRaw {
  id: number
  symbol: string
  name: string
  address: string
  decimals: number
  logo: string | null
  type: string
  price: string // String with decimal (e.g., "0.000003506941495885")
  priceChange: string | null // String percentage (e.g., "-100.00", "19.27")
  volume: string // String with scientific notation (e.g., "4.5252061070698613e+24")
  volumeChange: string | null // String percentage
  marketCap: string | null // String decimal (e.g., "3498.36", "5672742.77")
  liquidity: string | null // String decimal (e.g., "21.85", "12257.42")
  swaps: number
  makers: number
  security: number | null
  age: number | null
  primaryPair?: PrimaryPair // Optional: primary trading pair for this token
}

// Normalized data for frontend use (converted to numbers)
export interface TokenMarketData {
  id: number // Unique ID from API
  symbol: string
  name: string
  address: string
  decimals: number
  logo: string | null
  type: string // Token type: utility, stablecoin, meme, defi, etc
  price: number // Price in USD
  priceChange24h: number // Price change percentage (e.g., -100.00, 19.27)
  volume24h: number // Trading volume in USD (converted from Wei)
  volumeChange24h: number // Volume change percentage
  marketCap?: number // Market capitalization in USD
  liquidity?: number // Total liquidity in USD
  swaps: number // Number of swaps in 24h
  makers: number // Number of makers/liquidity providers
  security: number | null // Security score (0-100)
  age: number | null // Token age in seconds
  primaryPair?: PrimaryPair // Primary trading pair for this token
}

export interface TrendingToken extends TokenMarketData {
  volumeIncrease: number
  rank: number
}

// Social and project metadata for a token (from /api/tokens/:address/metadata)
export interface TokenMetadata {
  description: string | null
  website: string | null
  twitter: string | null
  telegram: string | null
  discord: string | null
  logoUrl: string | null
  deployedAt: string | null
  deployerAddress: string | null
  tags: string[] | null
  category: string | null
}

// ============================================================================
// Trading Pairs & Pools
// ============================================================================

export interface TradingPair {
  pairAddress: string
  token0: string
  token0Address: string
  token1: string
  token1Address: string
  dexName: string
  liquidity: number
  volume24h: number
  volumeChange24h: number
  price: number
  priceChange24h: number
  swapCount24h: number
}

export interface PoolInfo {
  pairAddress: string
  token0: string
  token0Address: string
  token1: string
  token1Address: string
  dexName: string
  reserves0: string
  reserves1: string
  liquidity: number
  volume24h: number
  fee: number
  apy?: number
}

// ============================================================================
// Swaps & Trading
// ============================================================================

export interface SwapQuoteRequest {
  tokenIn: string // address
  tokenOut: string // address
  amountIn: string // wei format
  slippage?: number // default 0.5%
}

export interface SwapQuoteResponse {
  amountOut: string
  priceImpact: number
  route: SwapRoute[]
  dex: string
  gasEstimate?: number
}

export interface SwapRoute {
  dex: string
  poolAddress: string
  tokenIn: string
  tokenOut: string
  amountIn: string
  amountOut: string
}

export interface SwapSimulationRequest extends SwapQuoteRequest {
  fromAddress: string
}

export interface SwapSimulationResponse extends SwapQuoteResponse {
  success: boolean
  gasUsed: number
  error?: string
}

// ============================================================================
// User Data (Orders, Positions, Balances)
// ============================================================================

export interface Order {
  id: string
  address: string
  type: 'limit' | 'market' | 'stop'
  side: 'buy' | 'sell'
  tokenIn: string
  tokenOut: string
  amountIn: string
  amountOut?: string
  price: number
  status: 'open' | 'filled' | 'cancelled' | 'partial'
  createdAt: number
  updatedAt: number
}

export interface Fill {
  id: string
  orderId: string
  address: string
  tokenIn: string
  tokenOut: string
  amountIn: string
  amountOut: string
  price: number
  fee: string
  txHash: string
  timestamp: number
}

export interface Position {
  id: string
  address: string
  tokenIn: string
  tokenOut: string
  entryPrice: number
  currentPrice: number
  amountIn: string
  currentValue: number
  pnl: number
  pnlPercentage: number
  openedAt: number
}

export interface PositionSummary {
  totalPositions: number
  totalValue: number
  totalPnl: number
  totalPnlPercentage: number
  winRate: number
}

export interface TradingStats {
  totalTrades: number
  totalVolume: number
  totalFees: number
  winRate: number
  avgPnl: number
  bestTrade: number
  worstTrade: number
}

export interface TokenBalance {
  symbol: string
  address: string
  balance: string // wei format
  balanceFormatted: number
  valueUSD: number
  price: number
}

export interface PortfolioSummary {
  totalValueUSD: number
  totalPnl: number
  totalPnlPercentage: number
  balances: TokenBalance[]
}

// ============================================================================
// Analytics
// ============================================================================

export interface GasStats {
  router: string
  avgGasUsed: number
  minGasUsed: number
  maxGasUsed: number
  totalSwaps: number
}

export interface RouterComparison {
  router: string
  avgGasUsed: number
  avgPriceImpact: number
  successRate: number
  totalVolume: number
  totalSwaps: number
  efficiency: number
}

export interface VolumeStats {
  period: TimeFrame
  totalVolume: number
  volumeByDex: Record<string, number>
  volumeByPair: Record<string, number>
  topPairs: Array<{ pair: string; volume: number }>
}

// ============================================================================
// WebSocket Events
// ============================================================================

export interface SwapEvent {
  event: 'swap'
  data: {
    txHash: string
    dex: string
    pairAddress: string
    token0: string
    token1: string
    amount0In: string
    amount1In: string
    amount0Out: string
    amount1Out: string
    trader: string
    timestamp: number
    price: number
    volumeUSD: number
  }
}

export interface WSConnectionEvent {
  event: 'connection'
  data: {
    status: 'connected' | 'disconnected'
    timestamp: number
  }
}

export interface WSErrorEvent {
  event: 'error'
  data: {
    message: string
    timestamp: number
  }
}

export type WSEvent = SwapEvent | WSConnectionEvent | WSErrorEvent

// ============================================================================
// API Response Wrapper
// ============================================================================

export interface APIResponse<T> {
  success: boolean
  data: T
  error?: string
  timestamp: number
}

export interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasNext: boolean
  }
  timestamp: number
}

// Special response for tokens market endpoint which has nested structure
export interface TokensMarketResponse {
  success: boolean
  data: {
    tokens: TokenMarketDataRaw[] // API returns raw data
    metadata: {
      timeframe: string
      sortBy: string
      order: string
    }
  }
  pagination: {
    total: number
    limit: number
    offset: number
  }
}

export interface TokenSearchResponse {
  success: boolean
  data: {
    query: string
    tokens: TokenMarketDataRaw[]
    count: number
  }
}

// ============================================================================
// Health & System
// ============================================================================

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'down'
  uptime: number
  version: string
  timestamp: number
}

export interface DetailedHealth extends HealthStatus {
  metrics: {
    memoryUsage: number
    cpuUsage: number
    activeConnections: number
  }
  services: {
    database: 'healthy' | 'degraded' | 'down'
    redis: 'healthy' | 'degraded' | 'down'
    blockchain: 'healthy' | 'degraded' | 'down'
  }
}

export interface DexIndexerStatus {
  dex: string
  lastBlock: number
  currentBlock: number
  syncProgress: number
  status: 'syncing' | 'synced' | 'error'
}
