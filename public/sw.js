/**
 * Custom Service Worker - Minimal PWA
 * Features: App install + Push notifications only
 * NO precaching, NO runtime caching (prevents retry loops)
 */

// Skip waiting and claim clients immediately
self.addEventListener('install', (event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      // Claim all clients
      self.clients.claim(),
      // Clear ALL caches from previous workbox sw
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            console.log('[SW] Deleting old cache:', cacheName)
            return caches.delete(cacheName)
          })
        )
      })
    ])
  )
})

// Fetch handler - pass through everything (no caching)
self.addEventListener('fetch', (event) => {
  // Just let the network handle everything - no caching
  return
})

// Push notification handler
self.addEventListener('push', (event) => {
  if (!event.data) return

  try {
    const data = event.data.json()
    const options = {
      body: data.body || 'New notification',
      icon: data.icon || '/icons/android-chrome-192x192.png',
      badge: data.badge || '/icons/favicon-32x32.png',
      vibrate: data.vibrate || [100, 50, 100],
      data: data.data || {},
      actions: data.actions || [],
      tag: data.tag || 'default',
      renotify: data.renotify || false,
    }

    event.waitUntil(
      self.registration.showNotification(data.title || 'Gwei Exchange', options)
    )
  } catch (e) {
    // Fallback for plain text
    event.waitUntil(
      self.registration.showNotification('Gwei Exchange', {
        body: event.data.text(),
        icon: '/icons/android-chrome-192x192.png',
      })
    )
  }
})

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const urlToOpen = event.notification.data?.url || '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Check if there's already a window open
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(urlToOpen)
          return client.focus()
        }
      }
      // Open new window if none found
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen)
      }
    })
  )
})

// Background sync (optional, for offline actions)
self.addEventListener('sync', (event) => {
  // Handle background sync if needed
  console.log('[SW] Background sync:', event.tag)
})

console.log('[SW] Custom minimal service worker loaded')
