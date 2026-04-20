/**
 * TypeScript Type Definitions for BalancesPositions Components
 * Industrial-grade type safety
 */

// ========================================
// View Mode Types
// ========================================

export type ViewMode = "table" | "card"

// ========================================
// Balance Data Types
// ========================================

export interface TokenBalance {
  asset: string
  symbol: string
  image: string
  totalBalance: string
  availableBalance: string
  usdValue: number
  apy: string
}

// ========================================
// Position Data Types
// ========================================

export interface Position {
  asset: string
  image?: string
  side: "long" | "short"
  leverage?: string
  positionSize: string
  entryPrice: string
  currentPrice: string
  pnl: string
  pnlPercentage: string
}

// ========================================
// Borrow Data Types
// ========================================

export interface Borrow {
  asset: string
  borrowedAmount: string
  collateralAmount: string
  interestRate: string
  healthFactor: string
  liquidationPrice: string
}

// ========================================
// Order Data Types
// ========================================

export interface Order {
  pair: string
  type: "limit" | "market" | "stop"
  side: "buy" | "sell"
  amount: string
  price: string
  filled: string
  status: "open" | "partial" | "filled" | "cancelled"
}

// ========================================
// History Data Types
// ========================================

export interface FillHistory {
  timestamp: string
  pair: string
  side: "buy" | "sell"
  amount: string
  price: string
  total: string
  fee: string
}

export interface OrderHistory {
  timestamp: string
  type: "swap" | "transfer_in" | "transfer_out" | "trade"
  asset: string
  amount: string
  price: string
  status: "completed" | "pending" | "failed"
  hash: string
}

export interface PositionHistory extends Position {
  // Extends Position type for closed positions
  exitTime?: string
}

// ========================================
// Component Props Types
// ========================================

export interface TabProps {
  viewMode: ViewMode
}

export interface BalancesTabProps extends TabProps {
  selectedRow: number | null
  onSelectRow: (index: number | null) => void
}

export interface TabHeaderProps {
  title: string
  badge?: {
    value: string | number
    variant?: "default" | "secondary" | "destructive"
  }
  isLoading?: boolean
  onRefresh?: () => void
  showRefresh?: boolean
  disabled?: boolean
  icon?: React.ReactNode
}

export interface LoadingOverlayProps {
  isLoading: boolean
}

export type EmptyStateIconType =
  | "Wallet"
  | "CreditCard"
  | "List"
  | "History"
  | "FileText"
  | "Layers"
  | "Activity"

export interface EmptyStateConfig {
  title: string
  description: string
  icon: EmptyStateIconType
  actionLabel?: string
  onAction?: () => void
}

// ========================================
// Table Configuration Types
// ========================================

export interface TableColumn<T> {
  key: keyof T | string
  header: string
  className?: string
  render?: (item: T, index: number) => React.ReactNode
  mobileHidden?: boolean
}

export interface DataTableProps<T> {
  data: T[]
  columns: TableColumn<T>[]
  onRowClick?: (item: T, index: number) => void
  selectedIndex?: number | null
  isLoading?: boolean
  stickyHeaderOffset?: number
}

// ========================================
// Utility Types
// ========================================

export type AsyncStatus = "idle" | "loading" | "success" | "error"

export interface AsyncState<T> {
  data: T | null
  status: AsyncStatus
  error: string | null
}
