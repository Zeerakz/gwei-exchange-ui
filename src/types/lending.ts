// Data shape for a single lending market row
export interface LendingMarketData {
  name: string
  symbol: string
  logo: string
  address: string
  decimals: number
  liquidationLTV: string
  ltv: string
  totalBorrow: string
  totalBorrowRaw: string
  totalSupply: string
  totalSupplyRaw: string
  borrowAPY: string
  supplyAPY: string
  utilization: string
  available: string
  availableRaw: string
  collateralFactor: string
  priceUSD: string
  aTokenAddress: string
  variableDebtTokenAddress: string
  stableDebtTokenAddress?: string
  borrowingEnabled: boolean
  stableBorrowingEnabled: boolean
  usageAsCollateralEnabled: boolean
}

// User position in a lending market
export interface UserLendingPosition {
  totalCollateralBase: bigint // Total collateral in USD (8 decimals)
  totalDebtBase: bigint // Total debt in USD (8 decimals)
  availableBorrowsBase: bigint // Available to borrow in USD
  currentLiquidationThreshold: bigint // Current liquidation threshold
  ltv: bigint // Current LTV
  healthFactor: bigint // Health factor (1e18 = 1.0)
}

// User balance in a specific reserve
export interface UserReserveBalance {
  suppliedAmount: bigint
  suppliedAmountFormatted: string
  suppliedValueUSD: number
  borrowedAmount: bigint
  borrowedAmountFormatted: string
  borrowedValueUSD: number
}

// Interest rate mode for borrowing
export enum InterestRateMode {
  NONE = 0,
  STABLE = 1,
  VARIABLE = 2,
}

// Lending action types
export type LendingAction = "supply" | "withdraw" | "borrow" | "repay"

// Transaction status for lending operations
export interface LendingTxStatus {
  status: "idle" | "approving" | "pending" | "success" | "error"
  hash?: string
  error?: string
}
