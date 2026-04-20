/**
 * Data Channel for Cross-Tab Communication
 *
 * Used by leader tab to broadcast real-time data updates to follower tabs.
 * Follower tabs don't need their own WebSocket connection - they receive
 * data from the leader via BroadcastChannel.
 */

const DATA_CHANNEL = 'gwei-market-data'

export type DataChannelType = 'market' | 'lending' | 'spot' | 'candles' | 'orderbook' | 'trades'

interface DataMessage<T = unknown> {
  type: DataChannelType
  data: T
  timestamp: number
  source: string // Tab ID that sent the message
}

type DataCallback<T = unknown> = (data: T) => void

class DataChannel {
  private channel: BroadcastChannel | null = null
  private listeners: Map<DataChannelType, Set<DataCallback>> = new Map()
  private initialized = false
  private tabId: string

  constructor() {
    this.tabId = typeof crypto !== 'undefined'
      ? crypto.randomUUID()
      : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`
  }

  /**
   * Initialize channel (call once on app mount)
   */
  init(): void {
    // Only run in browser
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
      return
    }

    if (this.initialized) return
    this.initialized = true

    try {
      this.channel = new BroadcastChannel(DATA_CHANNEL)
      this.channel.onmessage = this.handleMessage.bind(this)
      console.log('[DataChannel] Initialized')
    } catch (error) {
      console.warn('[DataChannel] Failed to initialize:', error)
    }
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(event: MessageEvent<DataMessage>): void {
    const { type, data, source } = event.data

    // Ignore messages from self
    if (source === this.tabId) return

    // Notify listeners for this data type
    const typeListeners = this.listeners.get(type)
    if (typeListeners) {
      typeListeners.forEach(callback => {
        try {
          callback(data)
        } catch (error) {
          console.error(`[DataChannel] Listener error for ${type}:`, error)
        }
      })
    }
  }

  /**
   * Broadcast data to all tabs (used by leader)
   */
  broadcast<T>(type: DataChannelType, data: T): void {
    // Ensure initialized
    this.init()

    try {
      const message: DataMessage<T> = {
        type,
        data,
        timestamp: Date.now(),
        source: this.tabId
      }
      this.channel?.postMessage(message)
    } catch (error) {
      console.warn('[DataChannel] Broadcast failed:', error)
    }
  }

  /**
   * Subscribe to a data type
   */
  subscribe<T>(type: DataChannelType, callback: DataCallback<T>): () => void {
    // Ensure initialized
    this.init()

    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set())
    }
    this.listeners.get(type)!.add(callback as DataCallback)

    // Return unsubscribe function
    return () => {
      const typeListeners = this.listeners.get(type)
      if (typeListeners) {
        typeListeners.delete(callback as DataCallback)
        if (typeListeners.size === 0) {
          this.listeners.delete(type)
        }
      }
    }
  }

  /**
   * Check if has subscribers for a type
   */
  hasSubscribers(type: DataChannelType): boolean {
    const typeListeners = this.listeners.get(type)
    return typeListeners ? typeListeners.size > 0 : false
  }

  /**
   * Get subscriber count for a type
   */
  getSubscriberCount(type: DataChannelType): number {
    return this.listeners.get(type)?.size || 0
  }

  /**
   * Cleanup
   */
  destroy(): void {
    this.channel?.close()
    this.channel = null
    this.listeners.clear()
    this.initialized = false
  }
}

// Singleton instance
export const dataChannel = new DataChannel()

// Re-export types
export type { DataMessage, DataCallback }
