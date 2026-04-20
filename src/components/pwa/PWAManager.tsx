"use client"

import { useEffect, useState } from "react"

/**
 * PWA Manager Component
 * Handles service worker registration, updates, and lifecycle
 */
export default function PWAManager() {
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false)
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)

  useEffect(() => {
    // Only register service worker in production and in supported browsers
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      process.env.NODE_ENV === 'production'
    ) {
      registerServiceWorker()
    }
  }, [])

  const registerServiceWorker = async () => {
    try {
      // Register the main service worker for caching
      const reg = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none' // Always fetch fresh SW file
      })

      setRegistration(reg)
      console.log('[PWA] Service worker registered successfully:', reg.scope)

      // Check for updates immediately
      reg.update()

      // Check for updates every hour
      setInterval(() => {
        console.log('[PWA] Checking for service worker updates...')
        reg.update()
      }, 60 * 60 * 1000) // 1 hour

      // Handle service worker updates
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing
        console.log('[PWA] New service worker found, installing...')

        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            console.log('[PWA] Service worker state changed to:', newWorker.state)

            // When the new service worker is installed and waiting
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('[PWA] New service worker installed, showing update prompt')
              setWaitingWorker(newWorker)
              setShowUpdatePrompt(true)
            }
          })
        }
      })

      // Handle controller change (when new SW takes over)
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        console.log('[PWA] Service worker controller changed, reloading page...')
        window.location.reload()
      })

      // Listen for messages from service worker
      navigator.serviceWorker.addEventListener('message', (event) => {
        console.log('[PWA] Message from service worker:', event.data)

        if (event.data && event.data.type === 'CACHE_UPDATED') {
          console.log('[PWA] Cache has been updated')
        }
      })

    } catch (error) {
      console.error('[PWA] Service worker registration failed:', error)
    }
  }

  const handleUpdate = () => {
    if (waitingWorker) {
      // Tell the waiting service worker to skip waiting and become active
      waitingWorker.postMessage({ type: 'SKIP_WAITING' })
      setShowUpdatePrompt(false)
    }
  }

  const handleDismiss = () => {
    setShowUpdatePrompt(false)
    // Show again in 24 hours if user dismisses
    localStorage.setItem('pwa-update-dismissed', Date.now().toString())
  }

  if (!showUpdatePrompt) {
    return null
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm animate-slide-up">
      <div className="rounded-lg bg-card2 p-4 shadow-lg ring-1 ring-yellow-500/20">
        {/* Update Icon */}
        <div className="mb-3 flex items-start">
          <div className="flex-shrink-0">
            <svg
              className="h-6 w-6 text-yellow-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </div>
          <div className="ml-3 flex-1">
            <h3 className="text-sm font-medium text-white">
              Update Available
            </h3>
            <p className="mt-1 text-xs text-gray-400">
              A new version of Gwei Exchange is ready. Update now for the latest features and improvements.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex space-x-2">
          <button
            onClick={handleUpdate}
            className="flex-1 rounded-md bg-yellow-600 px-3 py-2 text-sm font-medium text-white hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 focus:ring-offset-gray-900"
          >
            Update Now
          </button>
          <button
            onClick={handleDismiss}
            className="flex-1 rounded-md border border-gray-600 px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  )
}

// Export utility functions for external use
export const PWAUtils = {
  /**
   * Check if app is running as PWA
   */
  isPWA: (): boolean => {
    if (typeof window === 'undefined') return false

    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes('android-app://')
    )
  },

  /**
   * Check if service worker is supported
   */
  isServiceWorkerSupported: (): boolean => {
    return typeof window !== 'undefined' && 'serviceWorker' in navigator
  },

  /**
   * Get current service worker registration
   */
  getRegistration: async (): Promise<ServiceWorkerRegistration | undefined> => {
    if (!PWAUtils.isServiceWorkerSupported()) return undefined
    return navigator.serviceWorker.getRegistration()
  },

  /**
   * Manually check for updates
   */
  checkForUpdates: async (): Promise<void> => {
    const registration = await PWAUtils.getRegistration()
    if (registration) {
      await registration.update()
      console.log('[PWA] Manual update check completed')
    }
  },

  /**
   * Clear all caches
   */
  clearAllCaches: async (): Promise<void> => {
    if ('caches' in window) {
      const cacheNames = await caches.keys()
      await Promise.all(cacheNames.map(name => caches.delete(name)))
      console.log('[PWA] All caches cleared')
    }
  },

  /**
   * Unregister service worker (for debugging)
   */
  unregister: async (): Promise<void> => {
    const registration = await PWAUtils.getRegistration()
    if (registration) {
      await registration.unregister()
      console.log('[PWA] Service worker unregistered')
    }
  }
}
