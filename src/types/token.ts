/**
 * Token Types
 * Centralized token-related type definitions
 */

import type { Address } from "viem"

/**
 * Complete token information including metadata and pricing
 */
export interface TokenInfo {
  address: Address
  name: string
  symbol: string
  decimals: number
  logo?: string
  image?: string
  chainId?: number
  isNative?: boolean
}

/**
 * Token balance with amount and optional value in USD
 */
export interface TokenBalance {
  token: TokenInfo
  balance: string // Raw balance as string for precision
  formattedBalance: string // Human-readable balance
  valueUSD?: number
  lastUpdated?: number
}

/**
 * Token pair for trading
 */
export interface TokenPair {
  token0: TokenInfo
  token1: TokenInfo
}

/**
 * Token allowance information for Permit2
 */
export interface TokenAllowance {
  token: Address
  owner: Address
  spender: Address
  amount: bigint
  expiration?: number
}

/**
 * Token price information
 */
export interface TokenPrice {
  address: Address
  symbol: string
  price: number
  priceChange24h?: number
  volume24h?: number
  marketCap?: number
  lastUpdated: number
}

/**
 * Token metadata from chain/API
 */
export interface TokenMetadata {
  address: Address
  name: string
  symbol: string
  decimals: number
  totalSupply?: string
  logo?: string
}
