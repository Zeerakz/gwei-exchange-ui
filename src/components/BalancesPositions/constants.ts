/**
 * Constants for BalancesPositions Components
 * Eliminates magic numbers and centralizes configuration
 * Industrial-grade: Single source of truth
 */

// ========================================
// Z-Index Hierarchy
// ========================================

export const Z_INDEX = {
  HEADER: 20,
  TABLE_HEADER: 10,
  LOADING_OVERLAY: 30,
} as const

// ========================================
// Layout Dimensions
// ========================================

export const LAYOUT = {
  // Header heights
  DESKTOP_HEADER_HEIGHT: 50, // px
  MOBILE_HEADER_HEIGHT: 52,  // px

  // Row heights
  TABLE_ROW_HEIGHT: 72,      // px

  // Sticky positions
  DESKTOP_STICKY_TOP: '50px',
  MOBILE_STICKY_TOP: '52px',
} as const

// ========================================
// Image Fallbacks
// ========================================

export const DEFAULT_TOKEN_IMAGE = 'https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png'
export const FALLBACK_TOKEN_IMAGE = 'https://s2.coinmarketcap.com/static/img/coins/64x64/1.png'

// ========================================
// Mock Prices (TODO: Replace with real API)
// ========================================

export const MOCK_PRICES: Record<string, number> = {
  MON: 1.5,
  WMON: 1.5,
  USDT: 1.0,
  USDC: 1.0,
  DEFAULT: 0.5,
} as const

// ========================================
// Token Icons Mapping
// ========================================

export const TOKEN_ICON_MAP: Record<string, string> = {
  USDT: 'https://cryptologos.cc/logos/tether-usdt-logo.png',
  USDC: 'https://cryptologos.cc/logos/usd-coin-usdc-logo.png',
  WMON: 'https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png',
  MON: 'https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png',
} as const

// ========================================
// Animation Durations
// ========================================

export const ANIMATION = {
  LOADER_DURATION: 1.2, // seconds
  REFRESH_DEBOUNCE: 1000, // ms
} as const

// ========================================
// Breakpoints (matching Tailwind)
// ========================================

export const BREAKPOINTS = {
  MOBILE: 768, // px - md breakpoint
} as const
