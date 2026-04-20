/**
 * Custom TradingView Datafeed with WebSocket Real-time Updates
 *
 * Jupiter-style implementation:
 * - REST for historical data
 * - WebSocket for real-time candle updates (subscribeBars)
 * - Instant symbol switching (no loading)
 * - Client-side caching
 */

import type {
  IBasicDataFeed,
  LibrarySymbolInfo,
  Bar,
  ResolutionString,
  DatafeedConfiguration,
  HistoryCallback,
  SubscribeBarsCallback,
  OnReadyCallback,
  SearchSymbolsCallback,
  ResolveCallback,
  PeriodParams,
} from '@/../public/static/charting_library/charting_library'

import { wsManager, type CandlesChannelData } from '@/lib/api/websocket'
import type { CandleInterval, RawCandle } from '@/lib/api/types'

// Error callback type (TradingView uses string error messages)
type ErrorCallback = (reason: string) => void

// API Base URL
const API_BASE = process.env.NEXT_PUBLIC_API_URL || ''

// Resolution to interval mapping
const RESOLUTION_MAP: Record<string, CandleInterval> = {
  '1': '1m',
  '5': '5m',
  '15': '15m',
  '60': '1h',
  '240': '4h',
  'D': '1d',
  '1D': '1d',
  'W': '1w',
  '1W': '1w',
}

// Interval seconds for calculating data ranges
const INTERVAL_SECONDS: Record<CandleInterval, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
  '1w': 604800,
}

// Symbol info cache
const symbolInfoCache = new Map<string, LibrarySymbolInfo>()

// Bar data cache (symbol:resolution -> bars[])
const barCache = new Map<string, Bar[]>()

interface SymbolParts {
  symbol: string
  tokenAddress: string | null
  pairAddress: string | null
  quoteToken: 'WMON' | 'USDC'
}

/**
 * Parse symbol string into components
 * Format: "SYMBOL|TOKEN_ADDRESS|PAIR_ADDRESS|QUOTE" or variations
 */
function parseSymbol(symbolStr: string): SymbolParts {
  const parts = symbolStr.split('|')
  const symbol = parts[0] || 'WMON'
  const tokenAddress = parts[1] || null

  // Check if parts[2] is a valid address or quote token
  const isAddress = (val?: string) => val && val.startsWith('0x') && val.length === 42

  let pairAddress: string | null = null
  let quoteToken: 'WMON' | 'USDC' = 'WMON'

  if (parts.length === 4) {
    pairAddress = parts[2] || null
    quoteToken = (parts[3] as 'WMON' | 'USDC') || 'WMON'
  } else if (parts.length === 3) {
    if (isAddress(parts[2])) {
      pairAddress = parts[2]
    } else {
      quoteToken = (parts[2] as 'WMON' | 'USDC') || 'WMON'
    }
  }

  return { symbol, tokenAddress, pairAddress, quoteToken }
}

/**
 * Convert TradingView resolution to backend interval
 */
function resolutionToInterval(resolution: string): CandleInterval {
  return RESOLUTION_MAP[resolution] || '1h'
}

/**
 * Get cache key for bar data
 */
function getCacheKey(symbol: string, resolution: string): string {
  return `${symbol}:${resolution}`
}

/**
 * Custom TradingView Datafeed
 */
export class CustomDatafeed implements IBasicDataFeed {
  private subscriptions = new Map<string, () => void>()
  private lastBar = new Map<string, Bar>()
  private pairAddressMap = new Map<string, string>() // symbol -> pairAddress

  /**
   * DatafeedConfiguration
   */
  onReady(callback: OnReadyCallback): void {
    const config: DatafeedConfiguration = {
      supported_resolutions: ['1', '5', '15', '60', '240', '1D', '1W'] as ResolutionString[],
      exchanges: [{ value: 'GWEI', name: 'GWEI Exchange', desc: 'GWEI DEX on Monad' }],
      symbols_types: [{ name: 'crypto', value: 'crypto' }],
      supports_marks: false,
      supports_timescale_marks: false,
      supports_time: true,
    }

    // Delay callback to next tick (TradingView requirement)
    setTimeout(() => callback(config), 0)
  }

  /**
   * Search for symbols
   */
  searchSymbols(
    userInput: string,
    _exchange: string,
    _symbolType: string,
    onResult: SearchSymbolsCallback
  ): void {
    // For now, return empty - we don't need search since we control symbols
    onResult([])
  }

  /**
   * Resolve symbol info
   */
  resolveSymbol(
    symbolName: string,
    onResolve: ResolveCallback,
    onError: ErrorCallback
  ): void {
    // Check cache first
    const cached = symbolInfoCache.get(symbolName)
    if (cached) {
      setTimeout(() => onResolve(cached), 0)
      return
    }

    const { symbol, pairAddress } = parseSymbol(symbolName)

    // Store pair address for WebSocket subscription
    if (pairAddress) {
      this.pairAddressMap.set(symbolName, pairAddress)
    }

    // Determine price scale based on typical price range
    // For tokens with very small prices (< 0.0001), use higher precision
    const pricescale = 1000000 // 6 decimal places for crypto

    const symbolInfo: LibrarySymbolInfo = {
      name: symbolName,
      ticker: symbolName,
      description: `${symbol} on GWEI Exchange`,
      type: 'crypto',
      session: '24x7',
      exchange: 'GWEI',
      listed_exchange: 'GWEI',
      timezone: 'Etc/UTC',
      format: 'price',
      pricescale,
      minmov: 1,
      has_intraday: true,
      has_weekly_and_monthly: true,
      supported_resolutions: ['1', '5', '15', '60', '240', '1D', '1W'] as ResolutionString[],
      volume_precision: 2,
      data_status: 'streaming',
    }

    // Cache and resolve
    symbolInfoCache.set(symbolName, symbolInfo)
    setTimeout(() => onResolve(symbolInfo), 0)
  }

  /**
   * Get historical bars - Jupiter-style cache-first strategy
   */
  getBars(
    symbolInfo: LibrarySymbolInfo,
    resolution: ResolutionString,
    periodParams: PeriodParams,
    onResult: HistoryCallback,
    onError: ErrorCallback
  ): void {
    const { from, to, firstDataRequest } = periodParams
    const symbolName = symbolInfo.name
    const cacheKey = getCacheKey(symbolName, resolution)

    // JUPITER-STYLE: Cache-first strategy for instant switching!
    const cachedBars = barCache.get(cacheKey)
    if (cachedBars && cachedBars.length > 0) {
      // Filter cached bars by requested time range
      const fromMs = from * 1000
      const toMs = to * 1000
      const filteredBars = cachedBars.filter((b) => b.time >= fromMs && b.time <= toMs)

      // If we have enough cached data, return immediately
      if (filteredBars.length > 0) {
        console.log(`[CustomDatafeed] Cache HIT: ${symbolName} ${resolution} (${filteredBars.length} bars)`)

        // Return cached data instantly
        onResult(filteredBars, { noData: false })

        // Background refresh for newer data (stale-while-revalidate)
        if (firstDataRequest) {
          this.fetchAndCacheBars(symbolName, resolution, from, to)
        }
        return
      }
    }

    console.log(`[CustomDatafeed] Cache MISS: ${symbolName} ${resolution}`)

    // Cache miss - fetch from server
    this.fetchAndCacheBars(symbolName, resolution, from, to)
      .then((bars) => {
        // Filter to requested range — TradingView requires bars strictly within [from, to]
        // fetchAndCacheBars may return bars outside this range (e.g., backend returns latest N bars)
        const fromMs = from * 1000
        const toMs = to * 1000
        const filteredBars = bars.filter((b) => b.time >= fromMs && b.time <= toMs)
        onResult(filteredBars, { noData: filteredBars.length === 0 })
      })
      .catch((err) => {
        console.error('[CustomDatafeed] getBars error:', err)
        // Try to return stale cache data if available, filtered to requested range
        if (cachedBars && cachedBars.length > 0) {
          const fromMs = from * 1000
          const toMs = to * 1000
          const filteredStale = cachedBars.filter((b) => b.time >= fromMs && b.time <= toMs)
          if (filteredStale.length > 0) {
            onResult(filteredStale, { noData: false })
          } else {
            onError(err.message || 'Failed to load data')
          }
        } else {
          onError(err.message || 'Failed to load data')
        }
      })
  }

  /**
   * Fetch bars from API and update cache
   */
  private async fetchAndCacheBars(
    symbolName: string,
    resolution: string,
    from: number,
    to: number
  ): Promise<Bar[]> {
    const url = `${API_BASE}/api/datafeed/history?symbol=${encodeURIComponent(symbolName)}&resolution=${resolution}&from=${from}&to=${to}`

    const res = await fetch(url)
    const data = await res.json()

    if (data.s === 'ok' && data.t && data.t.length > 0) {
      const bars: Bar[] = data.t.map((time: number, i: number) => ({
        time: time * 1000, // TradingView expects milliseconds
        open: data.o[i],
        high: data.h[i],
        low: data.l[i],
        close: data.c[i],
        volume: data.v[i] || 0,
      }))

      // Sort by time ascending
      bars.sort((a, b) => a.time - b.time)

      // Store last bar for real-time updates
      const cacheKey = getCacheKey(symbolName, resolution)
      if (bars.length > 0) {
        this.lastBar.set(cacheKey, bars[bars.length - 1])
      }

      // Update cache - merge with existing bars
      const existingBars = barCache.get(cacheKey) || []
      const barMap = new Map<number, Bar>()

      // Add existing bars first
      for (const bar of existingBars) {
        barMap.set(bar.time, bar)
      }

      // Overwrite/add new bars
      for (const bar of bars) {
        barMap.set(bar.time, bar)
      }

      // Convert back to sorted array
      const mergedBars = Array.from(barMap.values()).sort((a, b) => a.time - b.time)
      barCache.set(cacheKey, mergedBars)

      return bars
    }

    return []
  }

  /**
   * Subscribe to real-time bar updates via WebSocket
   * This is the key method for Jupiter-style real-time updates!
   */
  subscribeBars(
    symbolInfo: LibrarySymbolInfo,
    resolution: ResolutionString,
    onTick: SubscribeBarsCallback,
    listenerGuid: string,
    _onResetCacheNeededCallback: () => void
  ): void {
    const symbolName = symbolInfo.name
    const { pairAddress } = parseSymbol(symbolName)
    const interval = resolutionToInterval(resolution)

    // Require pair address for WebSocket subscription
    if (!pairAddress) {
      console.warn('[CustomDatafeed] No pairAddress for WebSocket subscription:', symbolName)
      return
    }

    console.log(`[CustomDatafeed] subscribeBars: ${symbolName} ${resolution} (pair: ${pairAddress})`)

    // Handler for candle updates
    const handler = (data: CandlesChannelData['data']) => {
      // Only process if it matches our pair and interval
      if (data.pairAddress !== pairAddress || data.interval !== interval) {
        return
      }

      const candle: RawCandle = data.candle
      if (!candle) return

      // Convert to TradingView bar format (RawCandle has string values)
      const bar: Bar = {
        time: candle.timestamp * 1000, // milliseconds
        open: parseFloat(candle.open || '0'),
        high: parseFloat(candle.high || '0'),
        low: parseFloat(candle.low || '0'),
        close: parseFloat(candle.close || '0'),
        volume: parseFloat(candle.volumeToken1 || candle.volumeToken0 || '0') / 1e18,
      }

      // Get last bar for this symbol/resolution
      const cacheKey = getCacheKey(symbolName, resolution)
      const lastBar = this.lastBar.get(cacheKey)

      // Validate bar
      if (bar.time < 0 || isNaN(bar.open) || isNaN(bar.close)) {
        return
      }

      // Update or add bar
      if (lastBar && bar.time === lastBar.time) {
        // Update existing bar (candle still forming)
        this.lastBar.set(cacheKey, bar)
        onTick(bar)
      } else if (!lastBar || bar.time > lastBar.time) {
        // New bar
        this.lastBar.set(cacheKey, bar)
        onTick(bar)
      }

      // Also update cache
      const cachedBars = barCache.get(cacheKey)
      if (cachedBars) {
        const existingIndex = cachedBars.findIndex((b) => b.time === bar.time)
        if (existingIndex >= 0) {
          cachedBars[existingIndex] = bar
        } else {
          cachedBars.push(bar)
          cachedBars.sort((a, b) => a.time - b.time)
        }
      }
    }

    // Subscribe via wsManager
    const unsubscribe = wsManager.subscribeCandles(pairAddress, interval, handler)

    // Store unsubscribe function
    this.subscriptions.set(listenerGuid, unsubscribe)
  }

  /**
   * Unsubscribe from real-time updates
   */
  unsubscribeBars(listenerGuid: string): void {
    console.log(`[CustomDatafeed] unsubscribeBars: ${listenerGuid}`)

    const unsubscribe = this.subscriptions.get(listenerGuid)
    if (unsubscribe) {
      unsubscribe()
      this.subscriptions.delete(listenerGuid)
    }
  }

  /**
   * Get server time
   */
  getServerTime?(callback: (serverTime: number) => void): void {
    fetch(`${API_BASE}/api/datafeed/time`)
      .then((res) => res.text())
      .then((time) => {
        callback(parseInt(time, 10))
      })
      .catch(() => {
        callback(Math.floor(Date.now() / 1000))
      })
  }

  /**
   * Clear all caches (useful when switching tokens)
   */
  clearCache(): void {
    barCache.clear()
    this.lastBar.clear()
  }

  /**
   * Cleanup all subscriptions
   */
  cleanup(): void {
    for (const [guid, unsubscribe] of this.subscriptions) {
      unsubscribe()
    }
    this.subscriptions.clear()
    this.clearCache()
  }
}

// Singleton instance for reuse across symbol switches
let datafeedInstance: CustomDatafeed | null = null

// Common resolutions to pre-fetch for instant switching.
// Use '1D'/'1W' to match what TradingView widget passes to getBars()
// when initialized with interval:'1D' — keeps cache keys consistent.
const PREFETCH_RESOLUTIONS = ['1', '5', '15', '60', '240', '1D']

// Per-resolution time range in seconds.
// Sized to return ~500-1000 bars of recent data (API cap = 1000 bars).
// 1 year range for 1m resolution = 525k bars → API gives oldest 1000 (may be empty for new tokens).
// Use recent ranges so we always get fresh, relevant data.
const PREFETCH_RANGE_SECONDS: Record<string, number> = {
  '1':   24 * 60 * 60,             // 1 day  (~1440 bars of 1m, capped to 1000)
  '5':   7 * 24 * 60 * 60,         // 7 days (~2016 bars of 5m, capped to 1000)
  '15':  14 * 24 * 60 * 60,        // 14 days (~1344 bars of 15m, capped to 1000)
  '60':  90 * 24 * 60 * 60,        // 90 days (~2160 bars of 1h, capped to 1000)
  '240': 180 * 24 * 60 * 60,       // 180 days (~1080 bars of 4h, capped to 1000)
  '1D':  3 * 365 * 24 * 60 * 60,   // 3 years (~1095 bars of 1d)
}

/**
 * Get or create datafeed instance (singleton)
 */
export function getDatafeed(): CustomDatafeed {
  if (!datafeedInstance) {
    datafeedInstance = new CustomDatafeed()
  }
  return datafeedInstance
}

/**
 * Pre-fetch common resolutions in background (Jupiter-style)
 * Call this BEFORE widget creation so data is ready when TradingView requests it.
 * Also call on symbol switches for instant timeframe switching.
 *
 * Key detail: calls getDatafeed() to ensure the singleton exists — prefetchResolutions
 * can be called before createWidgetOptions (which normally creates the instance).
 */
export function prefetchResolutions(symbolName: string): void {
  // Ensure datafeed instance exists (creates it if null — safe to call anytime)
  const instance = getDatafeed()

  const now = Math.floor(Date.now() / 1000)

  console.log('[CustomDatafeed] Pre-fetching resolutions for:', symbolName)

  // Fire all requests with a small stagger (50ms) to avoid a thundering herd,
  // but fast enough that all requests are in-flight before widget initializes (~2s).
  PREFETCH_RESOLUTIONS.forEach((resolution, index) => {
    setTimeout(() => {
      const cacheKey = getCacheKey(symbolName, resolution)
      if (!barCache.has(cacheKey)) {
        const rangeSeconds = PREFETCH_RANGE_SECONDS[resolution] ?? 365 * 24 * 60 * 60
        const from = now - rangeSeconds

        instance['fetchAndCacheBars'](symbolName, resolution, from, now)
          .then((bars) => {
            console.log(`[CustomDatafeed] Pre-fetched ${resolution}: ${bars.length} bars`)
          })
          .catch(() => {
            // Background operation - silently ignore errors
          })
      }
    }, index * 50) // 50ms stagger: all 6 requests in-flight within 250ms
  })
}

/**
 * Reset datafeed instance
 */
export function resetDatafeed(): void {
  if (datafeedInstance) {
    datafeedInstance.cleanup()
    datafeedInstance = null
  }
}
