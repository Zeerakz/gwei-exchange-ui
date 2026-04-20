/**
 * Leader Election for Multi-Tab Coordination
 *
 * Implements leader election pattern used by Jupiter and other major DEXs.
 * Only the leader tab maintains WebSocket connection, other tabs receive
 * data via BroadcastChannel.
 *
 * Benefits:
 * - Single WebSocket connection across all tabs
 * - Reduced server load (N tabs = 1 connection)
 * - Automatic failover when leader tab closes
 */

const CHANNEL_NAME = 'gwei-leader-election'
const HEARTBEAT_INTERVAL = 2000 // 2 seconds
const LEADER_TIMEOUT = 5000 // 5 seconds without heartbeat = leader dead

interface LeaderMessage {
  type: 'heartbeat' | 'claim' | 'release' | 'ping'
  tabId: string
  timestamp: number
}

type LeaderChangeCallback = (isLeader: boolean) => void

class LeaderElection {
  private channel: BroadcastChannel | null = null
  private tabId: string
  private isLeader = false
  private lastHeartbeat = 0
  private listeners: LeaderChangeCallback[] = []
  private heartbeatTimer: NodeJS.Timeout | null = null
  private initialized = false

  constructor() {
    // Generate unique tab ID
    this.tabId = typeof crypto !== 'undefined'
      ? crypto.randomUUID()
      : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`
  }

  /**
   * Initialize leader election (call once on app mount)
   */
  init(): void {
    // Only run in browser
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
      // SSR or no BroadcastChannel support - act as leader
      this.isLeader = true
      return
    }

    if (this.initialized) return
    this.initialized = true

    try {
      this.channel = new BroadcastChannel(CHANNEL_NAME)
      this.channel.onmessage = this.handleMessage.bind(this)

      // Try to become leader on init
      this.tryBecomeLeader()

      // Start heartbeat check
      this.heartbeatTimer = setInterval(() => this.heartbeat(), HEARTBEAT_INTERVAL)

      // Release leadership on tab close
      window.addEventListener('beforeunload', () => this.release())

      // Handle visibility change - release if hidden for too long
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && this.isLeader) {
          // Don't immediately release, but other tabs can take over if needed
        }
      })

      console.log('[LeaderElection] Initialized, tabId:', this.tabId)
    } catch (error) {
      console.warn('[LeaderElection] Failed to initialize:', error)
      // Fallback: act as leader
      this.isLeader = true
    }
  }

  /**
   * Handle messages from other tabs
   */
  private handleMessage(event: MessageEvent<LeaderMessage>): void {
    const { type, tabId, timestamp } = event.data

    switch (type) {
      case 'heartbeat':
        if (tabId !== this.tabId) {
          this.lastHeartbeat = timestamp
          if (this.isLeader) {
            // Conflict resolution: lower tabId wins (deterministic, prevents cycling).
            // Lower tabId = lexicographically first UUID = persistent leader.
            // Both tabs will converge to the same winner on the first heartbeat exchange.
            if (tabId < this.tabId) {
              // Other tab has priority (lower tabId), yield leadership
              this.isLeader = false
              this.notifyListeners()
              console.log('[LeaderElection] Stepping down, yielding to primary tab:', tabId)
            }
            // else: we have priority (our tabId is lower), keep leadership.
            // Other tab will receive our next heartbeat and yield.
          }
        }
        break

      case 'claim':
        if (tabId !== this.tabId) {
          if (this.isLeader) {
            // We're already leader, assert dominance
            this.broadcast({ type: 'heartbeat', tabId: this.tabId, timestamp: Date.now() })
          } else {
            // Someone else claiming, update heartbeat
            this.lastHeartbeat = timestamp
          }
        }
        break

      case 'release':
        if (tabId !== this.tabId) {
          console.log('[LeaderElection] Leader released, attempting to claim')
          // Leader released, try to become leader after random delay
          setTimeout(() => this.tryBecomeLeader(), Math.random() * 500)
        }
        break

      case 'ping':
        // Respond with heartbeat if we're leader
        if (this.isLeader) {
          this.broadcast({ type: 'heartbeat', tabId: this.tabId, timestamp: Date.now() })
        }
        break
    }
  }

  /**
   * Try to become leader
   */
  private tryBecomeLeader(): void {
    const now = Date.now()

    // If no heartbeat for LEADER_TIMEOUT, become leader
    if (now - this.lastHeartbeat > LEADER_TIMEOUT) {
      this.isLeader = true
      this.broadcast({ type: 'claim', tabId: this.tabId, timestamp: now })
      this.notifyListeners()
      console.log('[LeaderElection] Became leader:', this.tabId)
    }
  }

  /**
   * Periodic heartbeat
   */
  private heartbeat(): void {
    if (this.isLeader) {
      // Send heartbeat to assert leadership
      this.broadcast({
        type: 'heartbeat',
        tabId: this.tabId,
        timestamp: Date.now()
      })
    } else {
      // Check if leader is dead
      if (Date.now() - this.lastHeartbeat > LEADER_TIMEOUT) {
        this.tryBecomeLeader()
      }
    }
  }

  /**
   * Release leadership (on tab close)
   */
  private release(): void {
    if (this.isLeader) {
      this.broadcast({
        type: 'release',
        tabId: this.tabId,
        timestamp: Date.now()
      })
      this.isLeader = false
      console.log('[LeaderElection] Released leadership')
    }
  }

  /**
   * Broadcast message to other tabs
   */
  private broadcast(message: LeaderMessage): void {
    try {
      this.channel?.postMessage(message)
    } catch (error) {
      console.warn('[LeaderElection] Broadcast failed:', error)
    }
  }

  /**
   * Notify all listeners of leader change
   */
  private notifyListeners(): void {
    this.listeners.forEach(fn => {
      try {
        fn(this.isLeader)
      } catch (error) {
        console.error('[LeaderElection] Listener error:', error)
      }
    })
  }

  /**
   * Subscribe to leader changes
   */
  onLeaderChange(callback: LeaderChangeCallback): () => void {
    this.listeners.push(callback)

    // Ensure initialized
    this.init()

    // Call with initial state
    callback(this.isLeader)

    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter(fn => fn !== callback)
    }
  }

  /**
   * Check if this tab is the leader
   */
  getIsLeader(): boolean {
    return this.isLeader
  }

  /**
   * Get this tab's ID
   */
  getTabId(): string {
    return this.tabId
  }

  /**
   * Force request leadership (for testing)
   */
  requestLeadership(): void {
    // Send ping to check for existing leader
    this.broadcast({ type: 'ping', tabId: this.tabId, timestamp: Date.now() })

    // Try to become leader after timeout
    setTimeout(() => {
      if (!this.isLeader && Date.now() - this.lastHeartbeat > LEADER_TIMEOUT) {
        this.tryBecomeLeader()
      }
    }, 1000)
  }

  /**
   * Cleanup (for testing)
   */
  destroy(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    this.release()
    this.channel?.close()
    this.channel = null
    this.listeners = []
    this.initialized = false
  }
}

// Singleton instance
export const leaderElection = new LeaderElection()
