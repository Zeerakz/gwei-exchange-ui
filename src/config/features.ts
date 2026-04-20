/**
 * Feature Flags Configuration
 *
 * Controls gradual rollout of WebSocket and caching features.
 * All flags can be overridden via environment variables.
 */

// ============================================================================
// Feature Flag Definitions
// ============================================================================

export interface FeatureFlags {
  // WebSocket Features
  USE_WEBSOCKET_MARKET: boolean
  USE_WEBSOCKET_LENDING: boolean
  USE_WEBSOCKET_SPOT: boolean
  USE_WEBSOCKET_CANDLES: boolean

  // Polling Control
  DISABLE_MARKET_POLLING: boolean
  DISABLE_LENDING_POLLING: boolean
  DISABLE_SPOT_POLLING: boolean
  DISABLE_BALANCE_POLLING: boolean

  // Multi-tab Features
  ENABLE_MULTI_TAB_SYNC: boolean
  ENABLE_LEADER_ELECTION: boolean

  // Performance Features
  ENABLE_PAGE_VISIBILITY_PAUSE: boolean
  ENABLE_SMART_REFETCH: boolean
}

// ============================================================================
// Default Values
// ============================================================================

const defaultFlags: FeatureFlags = {
  // WebSocket - Enabled now that backend implements channels
  // Backend sends data in TokenMarketDataRaw format
  USE_WEBSOCKET_MARKET: true,
  USE_WEBSOCKET_LENDING: true,
  USE_WEBSOCKET_SPOT: true,
  USE_WEBSOCKET_CANDLES: false, // Keep disabled until TradingView integration

  // Polling - Disable polling when WebSocket is enabled
  DISABLE_MARKET_POLLING: true, // Use WebSocket instead
  DISABLE_LENDING_POLLING: true, // Use WebSocket instead
  DISABLE_SPOT_POLLING: true, // Use WebSocket instead
  DISABLE_BALANCE_POLLING: true, // Balances should be on-demand

  // Multi-tab - Reduce server connections
  ENABLE_MULTI_TAB_SYNC: true,
  ENABLE_LEADER_ELECTION: true,

  // Performance - Reduce unnecessary requests
  ENABLE_PAGE_VISIBILITY_PAUSE: true,
  ENABLE_SMART_REFETCH: true,
}

// ============================================================================
// Environment Variable Overrides
// ============================================================================

function parseEnvBoolean(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined) return defaultValue
  return value.toLowerCase() === 'true' || value === '1'
}

function getFeatureFromEnv(key: keyof FeatureFlags): boolean {
  const envKey = `NEXT_PUBLIC_FEATURE_${key}`
  const envValue = process.env[envKey]
  return parseEnvBoolean(envValue, defaultFlags[key])
}

// ============================================================================
// Feature Flags Object
// ============================================================================

export const FEATURES: FeatureFlags = {
  USE_WEBSOCKET_MARKET: getFeatureFromEnv('USE_WEBSOCKET_MARKET'),
  USE_WEBSOCKET_LENDING: getFeatureFromEnv('USE_WEBSOCKET_LENDING'),
  USE_WEBSOCKET_SPOT: getFeatureFromEnv('USE_WEBSOCKET_SPOT'),
  USE_WEBSOCKET_CANDLES: getFeatureFromEnv('USE_WEBSOCKET_CANDLES'),

  DISABLE_MARKET_POLLING: getFeatureFromEnv('DISABLE_MARKET_POLLING'),
  DISABLE_LENDING_POLLING: getFeatureFromEnv('DISABLE_LENDING_POLLING'),
  DISABLE_SPOT_POLLING: getFeatureFromEnv('DISABLE_SPOT_POLLING'),
  DISABLE_BALANCE_POLLING: getFeatureFromEnv('DISABLE_BALANCE_POLLING'),

  ENABLE_MULTI_TAB_SYNC: getFeatureFromEnv('ENABLE_MULTI_TAB_SYNC'),
  ENABLE_LEADER_ELECTION: getFeatureFromEnv('ENABLE_LEADER_ELECTION'),

  ENABLE_PAGE_VISIBILITY_PAUSE: getFeatureFromEnv('ENABLE_PAGE_VISIBILITY_PAUSE'),
  ENABLE_SMART_REFETCH: getFeatureFromEnv('ENABLE_SMART_REFETCH'),
}

// ============================================================================
// Feature Check Functions
// ============================================================================

/**
 * Check if WebSocket should be used for a specific channel
 */
export function useWebSocketEnabled(channel: 'market' | 'lending' | 'spot' | 'candles'): boolean {
  const flags: Record<typeof channel, keyof FeatureFlags> = {
    market: 'USE_WEBSOCKET_MARKET',
    lending: 'USE_WEBSOCKET_LENDING',
    spot: 'USE_WEBSOCKET_SPOT',
    candles: 'USE_WEBSOCKET_CANDLES',
  }
  return FEATURES[flags[channel]]
}

/**
 * Check if polling should be disabled for a specific data type
 */
export function isPollingDisabled(dataType: 'market' | 'lending' | 'spot' | 'balance'): boolean {
  const flags: Record<typeof dataType, keyof FeatureFlags> = {
    market: 'DISABLE_MARKET_POLLING',
    lending: 'DISABLE_LENDING_POLLING',
    spot: 'DISABLE_SPOT_POLLING',
    balance: 'DISABLE_BALANCE_POLLING',
  }
  return FEATURES[flags[dataType]]
}

/**
 * Get refetch interval for React Query
 * Returns false if polling is disabled, otherwise returns the interval
 */
export function getRefetchInterval(
  dataType: 'market' | 'lending' | 'spot' | 'balance',
  defaultInterval: number
): number | false {
  if (isPollingDisabled(dataType)) {
    return false
  }
  return defaultInterval
}

/**
 * Check if multi-tab sync is enabled
 */
export function isMultiTabSyncEnabled(): boolean {
  return FEATURES.ENABLE_MULTI_TAB_SYNC && FEATURES.ENABLE_LEADER_ELECTION
}

/**
 * Check if page visibility pause is enabled
 */
export function isPageVisibilityPauseEnabled(): boolean {
  return FEATURES.ENABLE_PAGE_VISIBILITY_PAUSE
}

// ============================================================================
// Debug Helper
// ============================================================================

/**
 * Log all feature flags (development only)
 */
export function logFeatureFlags(): void {
  if (process.env.NODE_ENV === 'development') {
    console.log('[FeatureFlags]', FEATURES)
  }
}

// Log on module load in development
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  logFeatureFlags()
}
