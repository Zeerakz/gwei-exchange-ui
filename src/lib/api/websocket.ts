/**
 * WebSocket service for real-time data updates
 * Supports channel subscriptions: market, lending, spot, candles, orderbook
 * Auto-reconnect with exponential backoff
 */

import type {
  WSEvent,
  SwapEvent,
  TokenMarketDataRaw,
  RawCandle,
  CandleInterval
} from './types'

// ============================================================================
// Configuration
// ============================================================================

const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'wss://api.gwei.exchange/ws'
    : 'ws://localhost:3001/ws')

const RECONNECT_CONFIG = {
  maxRetries: 10,
  baseDelay: 1000, // 1s
  maxDelay: 30000, // 30s
}

// ============================================================================
// Channel Types
// ============================================================================

export type WSChannel = 'market' | 'lending' | 'spot' | 'candles' | 'orderbook' | 'trades'

export interface ChannelSubscription {
  channel: WSChannel
  params?: Record<string, unknown>
}

// Channel-specific data types
export interface MarketChannelData {
  type: 'market_data'
  data: {
    tokens: TokenMarketDataRaw[]
    timestamp: string
  }
}

export interface LendingChannelData {
  type: 'lending_data'
  data: {
    markets: LendingMarketData[]
    timestamp: string
  }
}

export interface LendingMarketData {
  symbol: string
  name: string
  address: string
  totalSupply: string
  totalBorrow: string
  supplyAPY: string
  borrowAPY: string
  utilization: string
  liquidity: string
}

export interface SpotChannelData {
  type: 'spot_data'
  data: {
    symbol: string
    price: number
    priceChange24h: number
    high24h: number
    low24h: number
    volume24h: number
    timestamp: string
  }
}

export interface CandlesChannelData {
  type: 'candles_data'
  data: {
    pairAddress: string
    interval: CandleInterval
    candle: RawCandle
  }
}

export interface OrderbookChannelData {
  type: 'orderbook_data'
  data: {
    symbol: string
    bids: Array<{ price: number; amount: number }>
    asks: Array<{ price: number; amount: number }>
    timestamp: string
  }
}

export interface TradesChannelData {
  type: 'trades_data'
  data: SwapEvent['data']
}

export type ChannelData =
  | MarketChannelData
  | LendingChannelData
  | SpotChannelData
  | CandlesChannelData
  | OrderbookChannelData
  | TradesChannelData

// ============================================================================
// WebSocket Manager
// ============================================================================

type EventHandler = (event: WSEvent) => void
type ChannelHandler<T = unknown> = (data: T) => void

export class WebSocketManager {
  private ws: WebSocket | null = null
  private listeners: Set<EventHandler> = new Set()
  private channelListeners: Map<WSChannel, Set<ChannelHandler>> = new Map()
  private activeSubscriptions: Map<WSChannel, ChannelSubscription> = new Map()
  private reconnectAttempts = 0
  private reconnectTimer: NodeJS.Timeout | null = null
  private isIntentionallyClosed = false
  private heartbeatInterval: NodeJS.Timeout | null = null
  private pendingSubscriptions: ChannelSubscription[] = []
  private isConnecting = false // Guard against multiple connect() calls

  constructor(private url: string = WS_URL) {}

  /**
   * Connect to WebSocket server
   * Only ONE connection is allowed at a time
   */
  connect(): void {
    // Guard: Already connected
    if (this.ws?.readyState === WebSocket.OPEN) {
      return
    }

    // Guard: Already connecting
    if (this.ws?.readyState === WebSocket.CONNECTING || this.isConnecting) {
      return
    }

    this.isIntentionallyClosed = false
    this.isConnecting = true

    try {
      this.ws = new WebSocket(this.url)

      this.ws.onopen = this.handleOpen.bind(this)
      this.ws.onmessage = this.handleMessage.bind(this)
      this.ws.onerror = this.handleError.bind(this)
      this.ws.onclose = this.handleClose.bind(this)
    } catch (error) {
      console.error('[WebSocket] Connection error:', error)
      this.isConnecting = false
      this.scheduleReconnect()
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.isIntentionallyClosed = true
    this.clearReconnectTimer()
    this.clearHeartbeat()

    if (this.ws) {
      this.ws.close()
      this.ws = null
    }

    // Disconnected
  }

  /**
   * Subscribe to WebSocket events (legacy method)
   * Note: Connection lifecycle is now managed by WebSocketProvider
   */
  subscribe(handler: EventHandler): () => void {
    this.listeners.add(handler)

    // Auto-connect on first subscription
    if (this.listeners.size === 1) {
      this.connect()
    }

    // Return unsubscribe function
    return () => {
      this.listeners.delete(handler)
      // NOTE: We do NOT disconnect here anymore
      // Connection lifecycle is managed by WebSocketProvider at app level
    }
  }

  /**
   * Check if connection is alive
   */
  isAlive(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  /**
   * Get active subscription count
   */
  getActiveSubscriptions(): number {
    return this.activeSubscriptions.size
  }

  /**
   * Get connection status
   */
  getStatus(): 'connecting' | 'connected' | 'disconnected' {
    if (!this.ws) return 'disconnected'

    switch (this.ws.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting'
      case WebSocket.OPEN:
        return 'connected'
      default:
        return 'disconnected'
    }
  }

  // ============================================================================
  // Channel Subscription Methods
  // ============================================================================

  /**
   * Subscribe to a channel with optional parameters
   * Note: Connection is managed by WebSocketProvider, not individual subscriptions
   */
  subscribeChannel<T>(
    channel: WSChannel,
    handler: ChannelHandler<T>,
    params?: Record<string, unknown>
  ): () => void {
    // Add handler to channel listeners
    if (!this.channelListeners.has(channel)) {
      this.channelListeners.set(channel, new Set())
    }

    const handlers = this.channelListeners.get(channel)!
    const isFirstHandler = handlers.size === 0
    handlers.add(handler as ChannelHandler)

    // Create subscription
    const subscription: ChannelSubscription = { channel, params }

    // Only send subscribe if this is the first handler for this channel
    if (isFirstHandler) {
      this.activeSubscriptions.set(channel, subscription)

      if (this.ws?.readyState === WebSocket.OPEN) {
        this.sendSubscribe(subscription)
      } else {
        // Queue for when connected (avoid duplicates)
        if (!this.pendingSubscriptions.some(s => s.channel === channel)) {
          this.pendingSubscriptions.push(subscription)
        }
        // NOTE: Don't call connect() here - WebSocketProvider manages connection
      }
    }

    // Return unsubscribe function
    return () => {
      const channelHandlers = this.channelListeners.get(channel)
      if (channelHandlers) {
        channelHandlers.delete(handler as ChannelHandler)

        // If no more handlers, unsubscribe from channel (but keep connection alive!)
        if (channelHandlers.size === 0) {
          this.channelListeners.delete(channel)
          this.activeSubscriptions.delete(channel)
          // Only send unsubscribe if connected
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.sendUnsubscribe(channel)
          }
        }
      }
    }
  }

  /**
   * Subscribe to market data channel
   */
  subscribeMarket(
    handler: ChannelHandler<MarketChannelData['data']>,
    options?: { limit?: number }
  ): () => void {
    return this.subscribeChannel('market', handler, options)
  }

  /**
   * Subscribe to lending data channel
   */
  subscribeLending(handler: ChannelHandler<LendingChannelData['data']>): () => void {
    return this.subscribeChannel('lending', handler)
  }

  /**
   * Subscribe to spot data channel for a specific symbol
   */
  subscribeSpot(
    symbol: string,
    handler: ChannelHandler<SpotChannelData['data']>
  ): () => void {
    return this.subscribeChannel('spot', handler, { symbol })
  }

  /**
   * Subscribe to candles data for a specific pair
   */
  subscribeCandles(
    pairAddress: string,
    interval: CandleInterval,
    handler: ChannelHandler<CandlesChannelData['data']>
  ): () => void {
    return this.subscribeChannel('candles', handler, { pairAddress, interval })
  }

  /**
   * Subscribe to orderbook data for a specific symbol
   */
  subscribeOrderbook(
    symbol: string,
    handler: ChannelHandler<OrderbookChannelData['data']>
  ): () => void {
    return this.subscribeChannel('orderbook', handler, { symbol })
  }

  /**
   * Subscribe to trades (swap events)
   */
  subscribeTrades(handler: ChannelHandler<SwapEvent['data']>): () => void {
    return this.subscribeChannel('trades', handler)
  }

  /**
   * Send subscribe message to server
   */
  private sendSubscribe(subscription: ChannelSubscription): void {
    const actionMap: Record<WSChannel, string> = {
      market: 'subscribe_market',
      lending: 'subscribe_lending',
      spot: 'subscribe_spot',
      candles: 'subscribe_candles',
      orderbook: 'subscribe_orderbook',
      trades: 'subscribe_trades'
    }

    const message = {
      action: actionMap[subscription.channel],
      ...subscription.params
    }

    this.send(message)
  }

  /**
   * Send unsubscribe message to server
   */
  private sendUnsubscribe(channel: WSChannel): void {
    const actionMap: Record<WSChannel, string> = {
      market: 'unsubscribe_market',
      lending: 'unsubscribe_lending',
      spot: 'unsubscribe_spot',
      candles: 'unsubscribe_candles',
      orderbook: 'unsubscribe_orderbook',
      trades: 'unsubscribe_trades'
    }

    this.send({ action: actionMap[channel] })
  }

  /**
   * Send JSON message to server
   */
  private send(message: object): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    }
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private handleOpen(): void {
    this.isConnecting = false // Reset connecting flag
    this.reconnectAttempts = 0
    this.startHeartbeat()

    // Collect all channels that need subscribing (avoid duplicates)
    const channelsToSubscribe = new Set<WSChannel>()

    // Add pending subscriptions
    for (const subscription of this.pendingSubscriptions) {
      channelsToSubscribe.add(subscription.channel)
    }

    // Add active subscriptions (for reconnect scenarios)
    for (const subscription of this.activeSubscriptions.values()) {
      channelsToSubscribe.add(subscription.channel)
    }

    // Send subscribe for each unique channel
    for (const channel of channelsToSubscribe) {
      const subscription = this.activeSubscriptions.get(channel) ||
        this.pendingSubscriptions.find(s => s.channel === channel)
      if (subscription) {
        this.sendSubscribe(subscription)
      }
    }

    // Clear pending
    this.pendingSubscriptions = []

    // Notify listeners
    const event: WSEvent = {
      event: 'connection',
      data: { status: 'connected', timestamp: Date.now() },
    }
    this.notifyListeners(event)
  }

  private handleMessage(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data)

      // Handle channel data
      if (data.type) {
        this.handleChannelData(data)
        return
      }

      // Handle legacy event types
      const wsEvent = data as WSEvent
      if (wsEvent.event === 'swap') {
        // Also notify trades channel listeners
        const tradesHandlers = this.channelListeners.get('trades')
        if (tradesHandlers) {
          tradesHandlers.forEach(handler => {
            try {
              handler(wsEvent.data)
            } catch (err) {
              console.error('[WebSocket] Trades handler error:', err)
            }
          })
        }
        this.notifyListeners(wsEvent)
      } else if (wsEvent.event === 'error') {
        console.error('[WebSocket] Server error:', wsEvent.data.message)
        this.notifyListeners(wsEvent)
      } else if (wsEvent.event === 'connection') {
        this.notifyListeners(wsEvent)
      }
    } catch (error) {
      console.error('[WebSocket] Failed to parse message:', error)
    }
  }

  /**
   * Handle channel-specific data
   */
  private handleChannelData(data: ChannelData): void {
    const channelMap: Record<string, WSChannel> = {
      'market_data': 'market',
      'lending_data': 'lending',
      'spot_data': 'spot',
      'candles_data': 'candles',
      'orderbook_data': 'orderbook',
      'trades_data': 'trades'
    }

    const channel = channelMap[data.type]
    if (!channel) {
      console.warn('[WebSocket] Unknown channel data type:', data.type)
      return
    }

    const handlers = this.channelListeners.get(channel)
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data.data)
        } catch (err) {
          console.error(`[WebSocket] ${channel} handler error:`, err)
        }
      })
    }
  }

  private handleError(error: Event): void {
    console.error('[WebSocket] Error:', error)

    const wsError: WSEvent = {
      event: 'error',
      data: {
        message: 'WebSocket connection error',
        timestamp: Date.now(),
      },
    }
    this.notifyListeners(wsError)
  }

  private handleClose(event: CloseEvent): void {
    console.log('[WebSocket] Closed:', event.code, event.reason)

    this.isConnecting = false // Reset connecting flag
    this.clearHeartbeat()

    const closeEvent: WSEvent = {
      event: 'connection',
      data: { status: 'disconnected', timestamp: Date.now() },
    }
    this.notifyListeners(closeEvent)

    // Attempt reconnection if not intentionally closed
    if (!this.isIntentionallyClosed) {
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= RECONNECT_CONFIG.maxRetries) {
      console.error('[WebSocket] Max reconnection attempts reached')
      return
    }

    this.clearReconnectTimer()

    // Exponential backoff
    const delay = Math.min(
      RECONNECT_CONFIG.baseDelay * Math.pow(2, this.reconnectAttempts),
      RECONNECT_CONFIG.maxDelay
    )

    console.log(
      `[WebSocket] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts + 1}/${RECONNECT_CONFIG.maxRetries})`
    )

    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++
      this.connect()
    }, delay)
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  private startHeartbeat(): void {
    this.clearHeartbeat()

    // Send ping every 30s to keep connection alive
    this.heartbeatInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }))
      }
    }, 30000)
  }

  private clearHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
      this.heartbeatInterval = null
    }
  }

  private notifyListeners(event: WSEvent): void {
    this.listeners.forEach((handler) => {
      try {
        handler(event)
      } catch (error) {
        console.error('[WebSocket] Listener error:', error)
      }
    })
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

export const wsManager = new WebSocketManager()

// ============================================================================
// React Hook for WebSocket
// ============================================================================

import { useEffect, useState } from 'react'

export interface UseWebSocketOptions {
  enabled?: boolean
  onSwap?: (swap: SwapEvent['data']) => void
  onError?: (error: string) => void
}

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const { enabled = true, onSwap, onError } = options
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected')
  const [latestSwap, setLatestSwap] = useState<SwapEvent['data'] | null>(null)

  useEffect(() => {
    if (!enabled) return

    const handleEvent = (event: WSEvent) => {
      if (event.event === 'connection') {
        setStatus(event.data.status === 'connected' ? 'connected' : 'disconnected')
      } else if (event.event === 'swap') {
        setLatestSwap(event.data)
        onSwap?.(event.data)
      } else if (event.event === 'error') {
        onError?.(event.data.message)
      }
    }

    // Subscribe to WebSocket events
    const unsubscribe = wsManager.subscribe(handleEvent)

    // Update initial status
    setStatus(wsManager.getStatus())

    return unsubscribe
  }, [enabled, onSwap, onError])

  return {
    status,
    latestSwap,
    isConnected: status === 'connected',
  }
}
