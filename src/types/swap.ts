/**
 * Swap and Trading Types
 * Centralized types for token swaps and trading operations
 */

import type { Address } from "viem"
import type { TokenInfo } from "./token"

/**
 * Swap parameters
 */
export interface SwapParams {
  tokenIn: Address
  tokenOut: Address
  amountIn: string
  amountOutMin?: string
  slippage?: number
  deadline?: number
  recipient?: Address
}

/**
 * Swap result
 */
export interface SwapResult {
  success: boolean
  hash?: string
  amountIn: string
  amountOut: string
  error?: string
  gasUsed?: string
}

/**
 * Swap configuration
 */
export interface SwapConfig {
  slippageTolerance: number // percentage (e.g., 0.5 for 0.5%)
  deadline: number // seconds
  enableMultihop: boolean
  maxHops?: number
}

/**
 * Swap route information
 */
export interface SwapRoute {
  path: Address[]
  tokens: TokenInfo[]
  pools: Address[]
  estimatedGas: bigint
  priceImpact: number
}

/**
 * Swap quote
 */
export interface SwapQuote {
  tokenIn: TokenInfo
  tokenOut: TokenInfo
  amountIn: string
  amountOut: string
  priceImpact: number
  route: SwapRoute
  gasEstimate: string
  minimumReceived: string
}

/**
 * Send transaction parameters
 */
export interface SendParams {
  token: Address
  recipient: Address
  amount: string
}
