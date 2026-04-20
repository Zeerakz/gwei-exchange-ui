/**
 * Portfolio and Position Types
 * Centralized types for portfolio management and positions
 */

import type { Address } from "viem"

/**
 * Balance data for a single asset
 */
export interface BalanceData {
  asset: string
  symbol: string
  logo?: string
  balance: string
  formattedBalance: string
  valueUSD: number
  priceUSD: number
  priceChange24h: number
  address?: Address
}

/**
 * Trading position data
 */
export interface PositionData {
  id: string
  market: string
  symbol: string
  logo?: string
  side: "long" | "short"
  size: string
  entryPrice: number
  currentPrice: number
  leverage: number
  pnl: number
  pnlPercentage: number
  liquidationPrice: number
  margin: number
  timestamp: number
}

/**
 * Portfolio asset information
 */
export interface PortfolioAsset {
  token: Address
  symbol: string
  name: string
  logo?: string
  balance: string
  valueUSD: number
  allocation: number // percentage
  priceChange24h: number
}

/**
 * Complete portfolio data
 */
export interface PortfolioData {
  totalValueUSD: number
  totalChange24h: number
  totalChangePercentage: number
  assets: PortfolioAsset[]
  positions: PositionData[]
  lastUpdated: number
}

/**
 * Order history entry
 */
export interface OrderHistoryEntry {
  id: string
  timestamp: number
  market: string
  side: "buy" | "sell"
  type: "market" | "limit"
  size: string
  price: number
  filled: string
  status: "pending" | "filled" | "cancelled"
  fee: number
}

/**
 * Open order
 */
export interface OpenOrder {
  id: string
  timestamp: number
  market: string
  side: "buy" | "sell"
  type: "limit" | "stop"
  size: string
  price: number
  filled: string
  remaining: string
  status: "pending" | "partial"
}

/**
 * Fill history entry
 */
export interface FillHistoryEntry {
  id: string
  timestamp: number
  market: string
  side: "buy" | "sell"
  size: string
  price: number
  fee: number
  orderId: string
}

/**
 * Borrow position
 */
export interface BorrowPosition {
  id: string
  asset: string
  symbol: string
  logo?: string
  borrowed: string
  valueUSD: number
  interestRate: number
  accruedInterest: number
  collateral: string
  collateralValue: number
  healthFactor: number
  timestamp: number
}
