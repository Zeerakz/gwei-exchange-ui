"use client"

/**
 * WebSocket Provider
 *
 * Manages a single persistent WebSocket connection at the app level.
 * This ensures fast navigation between pages without reconnection delays.
 *
 * Architecture:
 * - Single connection established when app loads
 * - Connection persists across all page navigations
 * - Only disconnects when user closes the tab/browser
 * - All components share this single connection
 * - Individual hooks only subscribe/unsubscribe to channels
 *
 * Benefits:
 * - Instant data on page navigation (no reconnect delay)
 * - Reduced server load (single connection per user)
 * - Better UX similar to Jupiter/Binance
 */

import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react'
import { wsManager } from '@/lib/api/websocket'
import { usePageVisibility } from '@/hooks/usePageVisibility'

interface WebSocketContextValue {
  isConnected: boolean
  status: 'connecting' | 'connected' | 'disconnected'
  reconnect: () => void
}

const WebSocketContext = createContext<WebSocketContextValue>({
  isConnected: false,
  status: 'disconnected',
  reconnect: () => {},
})

export function useWebSocketConnection() {
  return useContext(WebSocketContext)
}

interface WebSocketProviderProps {
  children: React.ReactNode
  /** Auto-connect when provider mounts (default: true) */
  autoConnect?: boolean
  /** Disconnect when tab is hidden for too long (default: 5 minutes) */
  disconnectAfterHiddenMs?: number
}

export function WebSocketProvider({
  children,
  autoConnect = true,
  disconnectAfterHiddenMs = 5 * 60 * 1000 // 5 minutes
}: WebSocketProviderProps) {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected')
  const isVisible = usePageVisibility()
  const hiddenAtRef = useRef<number | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Track when page becomes hidden
  useEffect(() => {
    if (!isVisible) {
      hiddenAtRef.current = Date.now()
    } else {
      // Page became visible
      if (hiddenAtRef.current) {
        const hiddenDuration = Date.now() - hiddenAtRef.current

        // If hidden for too long and disconnected, reconnect
        if (hiddenDuration > disconnectAfterHiddenMs && status === 'disconnected') {
          console.log('[WebSocket] Reconnecting after long hidden period')
          wsManager.connect()
        }

        hiddenAtRef.current = null
      }
    }
  }, [isVisible, disconnectAfterHiddenMs, status])

  // Connect on mount
  useEffect(() => {
    if (!autoConnect) return

    // Subscribe to connection status changes
    const handleEvent = (event: { event: string; data: any }) => {
      if (event.event === 'connection') {
        const newStatus = event.data.status === 'connected' ? 'connected' : 'disconnected'
        setStatus(newStatus)
      }
    }

    const unsubscribe = wsManager.subscribe(handleEvent)

    // Connect immediately (wsManager.connect() has guards against duplicate connections)
    wsManager.connect()

    // Set initial status based on current connection state
    setStatus(wsManager.getStatus())

    // Cleanup listener on unmount (but don't disconnect - Strict Mode will remount)
    return () => {
      unsubscribe()
    }
  }, [autoConnect])

  // Disconnect only when tab/browser actually closes
  useEffect(() => {
    const handleBeforeUnload = () => {
      wsManager.disconnect()
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [])

  // Handle browser/tab visibility for connection management
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        // Tab became visible - ensure connection is alive
        if (!wsManager.isAlive()) {
          console.log('[WebSocket] Tab visible, reconnecting...')
          wsManager.connect()
          setStatus('connecting')
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  // Handle browser online/offline events
  useEffect(() => {
    const handleOnline = () => {
      console.log('[WebSocket] Browser online, reconnecting...')
      if (!wsManager.isAlive()) {
        wsManager.connect()
        setStatus('connecting')
      }
    }

    const handleOffline = () => {
      console.log('[WebSocket] Browser offline')
      setStatus('disconnected')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const reconnect = useCallback(() => {
    console.log('[WebSocket] Manual reconnect requested')
    wsManager.disconnect()
    setTimeout(() => {
      wsManager.connect()
      setStatus('connecting')
    }, 100)
  }, [])

  const value: WebSocketContextValue = {
    isConnected: status === 'connected',
    status,
    reconnect,
  }

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  )
}

export default WebSocketProvider
