/**
 * Type-safe API endpoint definitions
 * All endpoints from api.gwei.exchange
 */

import { apiClient } from './client'
import type {
  RealtimePrice,
  Candle,
  OHLCVParams,
  TokenMarketData,
  TokensMarketResponse,
  TokenSearchResponse,
  TokenMetadata,
  TrendingToken,
  TradingPair,
  PoolInfo,
  SwapQuoteRequest,
  SwapQuoteResponse,
  SwapSimulationRequest,
  SwapSimulationResponse,
  Order,
  Fill,
  Position,
  PositionSummary,
  TradingStats,
  TokenBalance,
  PortfolioSummary,
  GasStats,
  RouterComparison,
  VolumeStats,
  HealthStatus,
  DetailedHealth,
  DexIndexerStatus,
  PaginationParams,
  SortParams,
  SortBy,
  TimeFrame,
} from './types'

// ============================================================================
// Price Feed & OHLCV
// ============================================================================

export const priceFeedAPI = {
  /** Get real-time price with 24h stats */
  getRealtime: (pair: string) =>
    apiClient.getUnwrapped<RealtimePrice>(`/api/price-feed/realtime/${pair}`),

  /** Get OHLCV candlestick data */
  getCandles: (pair: string, params?: OHLCVParams) =>
    apiClient.getUnwrapped<Candle[]>(`/api/price-feed/candles/${pair}`, { params: params as any }),

  /** Get latest price from recent swap */
  getCurrent: (pairAddress: string) =>
    apiClient.getUnwrapped<{ price: number; timestamp: number }>(
      `/api/price-feed/current/${pairAddress}`
    ),

  /** Get historical price data across DEXes */
  getHistory: (token0: string, token1: string, params?: { from?: number; to?: number; limit?: number }) =>
    apiClient.getUnwrapped<Candle[]>(`/api/price-feed/history/${token0}/${token1}`, { params: params as any }),

  /** Get OHLCV with timestamp filtering */
  getOHLCV: (pairAddress: string, params?: OHLCVParams) =>
    apiClient.getUnwrapped<Candle[]>(`/api/price-feed/ohlcv/${pairAddress}`, { params: params as any }),
}

// ============================================================================
// Trading Pairs & Pools
// ============================================================================

export const pairsAPI = {
  /** Get all available pairs with sorting/pagination */
  getAll: (params?: PaginationParams & SortParams) =>
    apiClient.getPaginated<TradingPair>('/api/price-feed/pairs', { params: params as any }),

  /** Get pairs for specific DEX */
  getByDex: (dexName: string, params?: PaginationParams & SortParams) =>
    apiClient.getPaginated<TradingPair>(`/api/price-feed/dex/${dexName}/pairs`, { params: params as any }),
}

export const poolsAPI = {
  /** Get detailed pool information */
  getPool: (pairAddress: string) =>
    apiClient.getUnwrapped<PoolInfo>(`/api/pools/${pairAddress}`),

  /** Get pool candle data */
  getPoolOHLCV: (pairAddress: string, params?: OHLCVParams) =>
    apiClient.getUnwrapped<Candle[]>(`/api/pools/${pairAddress}/ohlcv`, { params: params as any }),

  /** Get all pools with aggregated metrics */
  getAll: (params?: PaginationParams & SortParams) =>
    apiClient.getPaginated<PoolInfo>('/api/price-feed/pools', { params: params as any }),
}

// ============================================================================
// Tokens
// ============================================================================

export const tokensAPI = {
  /** Get all unique token symbols */
  getSymbols: () =>
    apiClient.getUnwrapped<string[]>('/api/tokens/symbols'),

  /** Get market data for all tokens - SECURED via Next.js proxy */
  getMarket: (params?: PaginationParams) =>
    apiClient.get<TokensMarketResponse>('/api/tokens/market', { params: params as any }),

  /** Get single token market data */
  getTokenMarket: (symbol: string) =>
    apiClient.getUnwrapped<TokenMarketData>(`/api/tokens/market/${symbol}`),

  /** Get trending tokens (highest volume increase) */
  getTrending: (params?: { limit?: number; timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<TrendingToken[]>('/api/tokens/trending', { params: params as any }),

  /** Get top price gainers */
  getGainers: (params?: { limit?: number; timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<TokenMarketData[]>('/api/tokens/gainers', { params: params as any }),

  /** Get top price losers */
  getLosers: (params?: { limit?: number; timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<TokenMarketData[]>('/api/tokens/losers', { params: params as any }),

  /** Search tokens by symbol, name, or address across ALL tokens in DB - SECURED via Next.js proxy */
  search: (q: string) =>
    apiClient.get<TokenSearchResponse>('/api/tokens/search', { params: { q } }),

  /** Get token social and project metadata (description, website, social links) */
  getMetadata: (address: string) =>
    apiClient.getUnwrapped<TokenMetadata>(`/api/tokens/${address}/metadata`),
}

// ============================================================================
// Swaps & Trading
// ============================================================================

export const swapsAPI = {
  /** Get swap quote using indexed DEX pool data */
  getQuote: (request: SwapQuoteRequest) =>
    apiClient.post<SwapQuoteResponse>('/api/swaps/quote', request),

  /** Simulate swap with gas estimation */
  simulate: (request: SwapSimulationRequest) =>
    apiClient.post<SwapSimulationResponse>('/api/simulation/simulate', request),

  /** Get multi-path routing simulation */
  simulateMultiPath: (request: SwapSimulationRequest) =>
    apiClient.post<SwapSimulationResponse>('/api/simulation/multi-path', request),
}

// ============================================================================
// User Data
// ============================================================================

export const ordersAPI = {
  /** Get active orders */
  getOpen: (address: string, params?: PaginationParams) =>
    apiClient.getPaginated<Order>(`/api/orders/${address}/open`, { params: params as any }),

  /** Get complete order history */
  getHistory: (address: string, params?: PaginationParams) =>
    apiClient.getPaginated<Order>(`/api/orders/${address}/history`, { params: params as any }),

  /** Get trade execution history */
  getFills: (address: string, params?: PaginationParams) =>
    apiClient.getPaginated<Fill>(`/api/orders/${address}/fills`, { params: params as any }),

  /** Get trading statistics */
  getStats: (address: string, params?: { timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<TradingStats>(`/api/orders/${address}/stats`, { params: params as any }),
}

export const positionsAPI = {
  /** Get open trading positions */
  getOpen: (address: string) =>
    apiClient.getUnwrapped<Position[]>(`/api/positions/${address}`),

  /** Get closed positions */
  getHistory: (address: string, params?: PaginationParams) =>
    apiClient.getPaginated<Position>(`/api/positions/${address}/history`, { params: params as any }),

  /** Get position performance metrics */
  getSummary: (address: string) =>
    apiClient.getUnwrapped<PositionSummary>(`/api/positions/${address}/summary`),
}

export const balancesAPI = {
  /** Get all token balances */
  getAll: (address: string) =>
    apiClient.getUnwrapped<TokenBalance[]>(`/api/balance/${address}`),

  /** Get portfolio summary */
  getSummary: (address: string) =>
    apiClient.getUnwrapped<PortfolioSummary>(`/api/balance/${address}/summary`),

  /** Get specific token balance */
  getToken: (address: string, tokenSymbol: string) =>
    apiClient.getUnwrapped<TokenBalance>(`/api/balance/${address}/token/${tokenSymbol}`),

  /** Get raw blockchain balances */
  getBlockchain: (address: string) =>
    apiClient.getUnwrapped<TokenBalance[]>(`/api/blockchain/balances/${address}`),

  /** Get formatted balances for frontend */
  getFormatted: (address: string) =>
    apiClient.getUnwrapped<TokenBalance[]>(`/api/blockchain/balances/${address}/formatted`),

  /** Get native MON token balance only */
  getNative: (address: string) =>
    apiClient.getUnwrapped<{ balance: string; balanceFormatted: number }>(
      `/api/blockchain/native-balance/${address}`
    ),
}

// ============================================================================
// Analytics
// ============================================================================

export const analyticsAPI = {
  /** Get gas usage per router */
  getGasStats: (params?: { timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<GasStats[]>('/api/analytics/aggregator/gas-stats', { params: params as any }),

  /** Get price impact statistics */
  getPriceImpact: (params?: { timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<{ avgImpact: number; maxImpact: number }>(
      '/api/analytics/aggregator/price-impact',
      { params: params as any }
    ),

  /** Get router performance comparison */
  getRouterComparison: (params?: { timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<RouterComparison[]>(
      '/api/analytics/aggregator/router-comparison',
      { params: params as any }
    ),

  /** Get ranked routers by metrics */
  getRouterRankings: (params?: { sortBy?: SortBy; timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<RouterComparison[]>('/api/v1/analytics/router-rankings', { params: params as any }),

  /** Get volume statistics */
  getVolume: (params?: { timeframe?: TimeFrame; groupBy?: 'dex' | 'pair' | 'token' }) =>
    apiClient.getUnwrapped<VolumeStats>('/api/v1/analytics/volume', { params: params as any }),

  /** Get market-wide volume by DEX/pair */
  getMarketVolume: (params?: { timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<VolumeStats>('/api/analytics/market/volume', { params: params as any }),

  /** Get DEX performance metrics */
  getDexComparison: (params?: { timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<RouterComparison[]>('/api/analytics/market/dex-comparison', { params: params as any }),

  /** Get top pairs by volume */
  getPairRankings: (params?: { limit?: number; timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<TradingPair[]>('/api/analytics/market/pair-rankings', { params: params as any }),

  /** Get token volume across pairs */
  getTokenVolume: (params?: { limit?: number; timeframe?: TimeFrame }) =>
    apiClient.getUnwrapped<Record<string, number>>('/api/analytics/market/token-volume', {
      params,
    }),
}

// ============================================================================
// Health & System
// ============================================================================

export const healthAPI = {
  /** Basic health check */
  getHealth: () => apiClient.get<HealthStatus>('/health'),

  /** Comprehensive system status */
  getStatus: () => apiClient.get<HealthStatus>('/health/status'),

  /** Production metrics and resources */
  getDetailed: () => apiClient.get<DetailedHealth>('/health/detailed'),

  /** DEX indexer synchronization status */
  getDexIndexerStatus: () => apiClient.getUnwrapped<DexIndexerStatus[]>('/health/dex-indexer-status'),
}
