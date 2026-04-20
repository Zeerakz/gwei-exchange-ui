/**
 * Centralized Type Exports
 * Single entry point for all type definitions
 *
 * Usage:
 * import type { TokenInfo, SwapParams, DepthChartData } from "@/types"
 */

// Site Configuration
export type { SiteConfig } from "./index.d"

// Market Data
export type { MarketData } from "./market"

// Lending
export type { LendingMarketData } from "./lending"

// Web3 and Transactions
export type { Transaction, AlchemyMinedTransaction } from "./web3"

// Turnkey Authentication
export type {
  Attestation,
  Email,
  Account,
  Wallet,
  User,
  Authenticator,
  PreferredWallet,
  ReadOnlySession,
  OauthProviderParams,
} from "./turnkey"

// Depth Charts and Trading
export type {
  DepthDataPoint,
  DepthChartData,
  Trade,
  OrderBookEntry,
  OrderBook,
} from "./depth"

// Token Types
export type {
  TokenInfo,
  TokenBalance,
  TokenPair,
  TokenAllowance,
  TokenPrice,
  TokenMetadata,
} from "./token"

// Contract Interactions
export type {
  ContractFunction,
  ExecuteContractParams,
  ContractResult,
  SmartContractConfig,
  BundledCall,
  BatchCallResult,
} from "./contract"

// Swap and Trading
export type {
  SwapParams,
  SwapResult,
  SwapConfig,
  SwapRoute,
  SwapQuote,
  SendParams,
} from "./swap"

// Portfolio and Positions
export type {
  BalanceData,
  PositionData,
  PortfolioAsset,
  PortfolioData,
  OrderHistoryEntry,
  OpenOrder,
  FillHistoryEntry,
  BorrowPosition,
} from "./portfolio"
