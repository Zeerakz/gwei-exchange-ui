/**
 * Depth Chart and Order Book Types
 * Centralized types for depth charts, order books, and trading data
 */

/**
 * Single data point in depth chart
 */
export interface DepthDataPoint {
  price: number
  volume: number
}

/**
 * Complete depth chart data structure with buy and sell sides
 */
export interface DepthChartData {
  buy: DepthDataPoint[]
  sell: DepthDataPoint[]
}

/**
 * Individual trade data
 */
export interface Trade {
  price: number
  volume: number
  timestamp: number
  trader?: string
  direction: "buy" | "sell"
}

/**
 * Order book entry
 */
export interface OrderBookEntry {
  price: number
  volume: number
}

/**
 * Complete order book structure
 */
export interface OrderBook {
  buy: OrderBookEntry[]
  sell: OrderBookEntry[]
}
