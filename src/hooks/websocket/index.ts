/**
 * WebSocket Hooks Index
 *
 * Central export for all WebSocket-related hooks.
 * These hooks provide real-time data updates with multi-tab support.
 */

// Market Data
export {
  useMarketWebSocket,
  useMarketDataWithWebSocket,
  type UseMarketWebSocketOptions,
  type UseMarketWebSocketResult,
} from '../useMarketWebSocket'

// Lending Data
export {
  useLendingWebSocket,
  useLendingMarkets,
  type UseLendingWebSocketOptions,
  type UseLendingWebSocketResult,
} from '../useLendingWebSocket'

// Spot/Trading Data
export {
  useSpotWebSocket,
  useCandlesWebSocket,
  type SpotData,
  type UseSpotWebSocketOptions,
  type UseSpotWebSocketResult,
} from '../useSpotWebSocket'

// Page Visibility
export {
  usePageVisibility,
  usePageVisibilityCallback,
  useShouldFetch,
  useVisibleEffect,
  useHiddenDuration,
  useVisibleInterval,
  useVisibleTimeout,
} from '../usePageVisibility'

// Re-export multi-tab utilities
export { useIsLeader } from '@/lib/multi-tab'
