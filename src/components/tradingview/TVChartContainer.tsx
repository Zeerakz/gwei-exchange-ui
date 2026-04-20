"use client"
/**
 * TradingView Chart Container - Jupiter-style Implementation
 *
 * Features:
 * - Singleton widget (no recreation on symbol change)
 * - setSymbol() for instant switching
 * - WebSocket real-time candle updates
 * - Persistent chart state across navigation
 * - Quote currency synced with orderbook (via MobX store)
 */

import { useEffect, useRef, useState, useCallback } from "react"
import { observer } from "mobx-react-lite"
import { reaction } from "mobx"
import {
  ChartingLibraryWidgetOptions,
  IChartingLibraryWidget,
  LanguageCode,
  ResolutionString,
  widget,
} from "@/../public/static/charting_library"
import AppLoader from "@/components/AppLoader"
import useMediaQuery from "@/hooks/useMediaQuery"
import { getDatafeed, resetDatafeed, prefetchResolutions } from "@/lib/tradingview/customDatafeed"
import { latestTradeStore, type QuoteCurrency } from "@/stores/LatestTradeStore"

type QuoteToken = 'WMON' | 'USDC'

// Convert between store's QuoteCurrency and internal QuoteToken
const toQuoteToken = (currency: QuoteCurrency): QuoteToken => currency === 'USD' ? 'USDC' : 'WMON'
const toQuoteCurrency = (token: QuoteToken): QuoteCurrency => token === 'USDC' ? 'USD' : 'MON'

interface TVChartContainerProps extends Partial<ChartingLibraryWidgetOptions> {
  symbol?: string
  onQuoteChange?: (quote: QuoteToken) => void
}

// Singleton widget reference (persists across renders/mounts)
let globalWidgetRef: IChartingLibraryWidget | null = null
let globalContainerId: string | null = null
let isWidgetReady = false

// Keep track of current symbol to detect changes
let currentSymbol: string | null = null

// Reference to the quote toggle button for updating
let quoteButtonElement: HTMLElement | null = null

export const TVChartContainer = observer((props: TVChartContainerProps) => {
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const [isLoading, setIsLoading] = useState(true)
  // Initialize from store, keep in sync via reaction
  const [quoteToken, setQuoteToken] = useState<QuoteToken>(() => toQuoteToken(latestTradeStore.quoteCurrency))
  const isMobile = useMediaQuery("(max-width: 768px)")
  const buttonCreatedRef = useRef(false)

  // Generate unique container ID
  const containerId = useRef(`tv_chart_${Date.now()}`).current

  // Sync with store's quoteCurrency (when orderbook toggle changes)
  useEffect(() => {
    const dispose = reaction(
      () => latestTradeStore.quoteCurrency,
      (storeCurrency) => {
        const storeQuote = toQuoteToken(storeCurrency)
        if (storeQuote !== quoteToken) {
          setQuoteToken(storeQuote)
          // Update button UI if it exists
          if (quoteButtonElement) {
            updateQuoteButtonUI(quoteButtonElement, storeQuote)
          }
        }
      }
    )
    return () => dispose()
  }, [quoteToken])

  /**
   * Create widget configuration
   */
  const createWidgetOptions = useCallback((containerElement: HTMLElement, symbolWithQuote: string): ChartingLibraryWidgetOptions => {
    // Base disabled features - Jupiter style
    const disabledFeatures = [
      "use_localstorage_for_settings",
      "header_compare",
      "header_symbol_search",
      "header_saveload",
      "symbol_search_hot_key",
      "display_market_status",
      "header_undo_redo",
      ...(isMobile ? ["timeframes_toolbar", "left_toolbar"] : []),
    ] as const

    // Enabled features - Jupiter style
    const enabledFeatures = [
      "hide_left_toolbar_by_default",
      "hide_resolution_in_legend",
      "hide_legend_by_default",
    ] as const

    return {
      symbol: symbolWithQuote,
      datafeed: getDatafeed(), // Use custom WebSocket-enabled datafeed
      interval: (props.interval as ResolutionString) || ("1D" as ResolutionString),
      container: containerElement,
      library_path: props.library_path || "/static/charting_library/",
      locale: (props.locale as LanguageCode) || "en",
      charts_storage_url: props.charts_storage_url,
      charts_storage_api_version: props.charts_storage_api_version,
      client_id: props.client_id,
      user_id: props.user_id,
      fullscreen: props.fullscreen ?? false,
      autosize: props.autosize ?? true,

      // Time frames like Jupiter
      time_frames: [
        { text: "5y", resolution: "1W" as ResolutionString, description: "5 Years" },
        { text: "1y", resolution: "1D" as ResolutionString, description: "1 Year" },
        { text: "6m", resolution: "1D" as ResolutionString, description: "6 Months" },
        { text: "3m", resolution: "4H" as ResolutionString, description: "3 Months" },
        { text: "1m", resolution: "1H" as ResolutionString, description: "1 Month" },
        { text: "5d", resolution: "15" as ResolutionString, description: "5 Days" },
        { text: "1d", resolution: "5" as ResolutionString, description: "1 Day" },
      ],
      disabled_features: disabledFeatures as any,
      enabled_features: enabledFeatures as any,
      toolbar_bg: "#131319",
      overrides: {
        "paneProperties.background": "#131319",
        "paneProperties.backgroundType": "solid",
        "paneProperties.vertGridProperties.color": "#212130",
        "paneProperties.horzGridProperties.color": "#212130",
        "symbolWatermarkProperties.transparency": 90,
        "scalesProperties.textColor": "#AAA",
        "paneProperties.legendProperties.showLegend": false,
        "paneProperties.legendProperties.showStudyArguments": false,
        "paneProperties.legendProperties.showStudyTitles": false,
        "paneProperties.legendProperties.showStudyValues": false,
        "paneProperties.legendProperties.showSeriesTitle": false,
        "paneProperties.legendProperties.showSeriesOHLC": true,
        "paneProperties.legendProperties.showBarChange": false,
        "paneProperties.legendProperties.showVolume": false,
        "mainSeriesProperties.showPriceLine": true,
      },
      studies_overrides: {
        "volume.volume.transparency": 50,
        "volume.show ma": false,
      },
      theme: "dark",
    }
  }, [isMobile, props.interval, props.library_path, props.locale, props.charts_storage_url, props.charts_storage_api_version, props.client_id, props.user_id, props.fullscreen, props.autosize])

  /**
   * Update quote button appearance
   */
  const updateQuoteButtonUI = useCallback((button: HTMLElement, quote: QuoteToken) => {
    const displayQuote = quote === 'WMON' ? 'MON' : 'USD'
    const quoteColor = quote === 'WMON' ? '#a78bfa' : '#4ade80'
    const nextQuote = quote === 'WMON' ? 'USD' : 'MON'
    button.setAttribute('title', `Switch to ${nextQuote} pair`)
    button.innerHTML = `<span style="color: ${quoteColor};">${displayQuote}</span>`
  }, [])

  /**
   * Create quote toggle button in chart header
   */
  const createQuoteButton = useCallback((tvWidget: IChartingLibraryWidget, currentQuote: QuoteToken) => {
    if (buttonCreatedRef.current) return

    try {
      const button = tvWidget.createButton()
      button.style.cursor = 'pointer'
      button.style.padding = '0 8px'
      button.style.fontSize = '12px'
      button.style.fontWeight = '600'

      // Set initial appearance
      updateQuoteButtonUI(button, currentQuote)

      // Store button reference for updates
      quoteButtonElement = button

      button.addEventListener('click', () => {
        // Toggle quote via store (syncs with orderbook)
        const currentCurrency = latestTradeStore.quoteCurrency
        const newCurrency: QuoteCurrency = currentCurrency === 'MON' ? 'USD' : 'MON'
        latestTradeStore.setQuoteCurrency(newCurrency)
        // Note: quoteToken state will be updated via reaction, which triggers chart symbol change
      })

      buttonCreatedRef.current = true
    } catch (e) {
      console.warn('[TVChart] Failed to create custom button:', e)
    }
  }, [props, updateQuoteButtonUI])

  /**
   * Build symbol string with quote token
   */
  const buildSymbolWithQuote = useCallback((baseSymbol: string, quote: QuoteToken): string => {
    if (baseSymbol.includes('|')) {
      // Already has token/pair info, append quote
      const parts = baseSymbol.split('|')
      if (parts.length === 4) {
        // Replace existing quote
        parts[3] = quote
        return parts.join('|')
      } else if (parts.length === 3) {
        // Add quote
        return `${baseSymbol}|${quote}`
      }
    }
    return baseSymbol
  }, [])

  // Initialize widget or change symbol
  useEffect(() => {
    if (!chartContainerRef.current || !props.symbol) return

    const symbolWithQuote = buildSymbolWithQuote(props.symbol, quoteToken)

    // Check if container has changed (e.g., after lite/pro mode switch)
    // If container changed, we need to recreate widget even if it "exists"
    const containerChanged = globalContainerId !== null && globalContainerId !== containerId

    // Case 1: Widget exists, container same, ready - just change symbol (INSTANT!)
    if (globalWidgetRef && isWidgetReady && !containerChanged && currentSymbol !== symbolWithQuote) {
      console.log('[TVChart] Switching symbol (instant):', currentSymbol, '->', symbolWithQuote)

      // Pre-fetch new symbol's data in parallel with setSymbol for instant timeframe switching
      prefetchResolutions(symbolWithQuote)

      try {
        // Use setSymbol for instant switching - no loading!
        globalWidgetRef.activeChart().setSymbol(symbolWithQuote)
        currentSymbol = symbolWithQuote
        setIsLoading(false)
        return
      } catch (e) {
        console.warn('[TVChart] setSymbol failed, will recreate:', e)
        // Fall through to recreation
      }
    }

    // Case 2: Same symbol, same container - nothing to do
    if (currentSymbol === symbolWithQuote && globalWidgetRef && isWidgetReady && !containerChanged) {
      setIsLoading(false)
      return
    }

    // Log if container changed (for debugging)
    if (containerChanged) {
      console.log('[TVChart] Container changed, recreating widget')
    }

    // Case 3: Need to create new widget
    // This happens on first mount or after cleanup
    console.log('[TVChart] Creating new widget for:', symbolWithQuote)
    setIsLoading(true)

    // Cleanup old widget if exists
    if (globalWidgetRef) {
      try {
        globalWidgetRef.remove()
      } catch (e) {
        // Ignore
      }
      globalWidgetRef = null
      isWidgetReady = false
      buttonCreatedRef.current = false
    }

    // Set container ID for this element
    chartContainerRef.current.id = containerId
    globalContainerId = containerId

    // Pre-fetch all resolutions NOW, in parallel with widget initialization.
    // Widget takes ~2s to initialize — this head-start means data is cached
    // before TradingView even calls getBars() for the first time.
    prefetchResolutions(symbolWithQuote)

    // Create new widget
    const widgetOptions = createWidgetOptions(chartContainerRef.current, symbolWithQuote)
    const tvWidget = new widget(widgetOptions)
    globalWidgetRef = tvWidget
    currentSymbol = symbolWithQuote

    tvWidget.onChartReady(() => {
      isWidgetReady = true
      setIsLoading(false)

      // Apply CSS customization
      tvWidget.setCSSCustomProperty("--tv-color-pane-background", "#131319")
      tvWidget.setCSSCustomProperty("--tv-color-toolbar-divider-background", "rgba(0, 0,0,0)")
      tvWidget.setCSSCustomProperty("--tv-color-platform-background", "#131319")

      // Create quote toggle button
      createQuoteButton(tvWidget, quoteToken)

      console.log('[TVChart] Widget ready for:', symbolWithQuote)
    })

    // Cleanup on unmount (only cleanup listeners, keep widget for reuse)
    return () => {
      // Don't destroy widget on unmount - keep it for instant switching
      // Only reset on full page navigation (handled by resetDatafeed)
    }
  }, [props.symbol, quoteToken, containerId, buildSymbolWithQuote, createWidgetOptions, createQuoteButton])

  // Handle quote token changes with instant symbol switch
  useEffect(() => {
    if (!props.symbol || !globalWidgetRef || !isWidgetReady) return

    const symbolWithQuote = buildSymbolWithQuote(props.symbol, quoteToken)

    if (currentSymbol !== symbolWithQuote) {
      console.log('[TVChart] Quote changed, switching symbol:', currentSymbol, '->', symbolWithQuote)

      try {
        globalWidgetRef.activeChart().setSymbol(symbolWithQuote)
        currentSymbol = symbolWithQuote
      } catch (e) {
        console.warn('[TVChart] setSymbol for quote change failed:', e)
      }
    }
  }, [quoteToken, props.symbol, buildSymbolWithQuote])

  // Cleanup on full unmount (e.g., navigating away from spot page)
  useEffect(() => {
    return () => {
      // Full cleanup only when component is being destroyed
      // This allows widget reuse when switching tokens
    }
  }, [])

  return (
    <div className="relative" style={{ height: "calc(48vh)" }}>
      {/* Loading overlay - minimal, only shows on first load */}
      {isLoading && (
        <div className="absolute inset-0 z-50 bg-[#131319]">
          <AppLoader
            visible={isLoading}
            variant="inline"
            size={64}
            className="h-full"
            backdropClassName="bg-[#131319]"
            autoHideOnWindowLoad={false}
            durationSec={1.5}
          />
        </div>
      )}

      {/* Chart Container */}
      <div
        ref={chartContainerRef}
        style={{ height: "100%", backgroundColor: "transparent" }}
        className={isLoading ? "opacity-0" : "opacity-100 transition-opacity duration-300"}
      />
    </div>
  )
})

/**
 * Force cleanup widget (call when leaving the spot page entirely)
 */
export function cleanupTVWidget(): void {
  if (globalWidgetRef) {
    try {
      globalWidgetRef.remove()
    } catch (e) {
      // Ignore
    }
    globalWidgetRef = null
    isWidgetReady = false
    currentSymbol = null
    globalContainerId = null
    quoteButtonElement = null
  }
  resetDatafeed()
}
