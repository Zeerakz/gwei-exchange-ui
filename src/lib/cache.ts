import { LRUCache } from 'lru-cache'

type CacheKey = string
type CacheValue = any

const cache = new LRUCache<CacheKey, CacheValue>({
  max: 500, // Maximum number of items
  ttl: 1000 * 60 * 5, // 5 minutes default TTL
  updateAgeOnGet: true,
  updateAgeOnHas: false,
})

export function getCached<T>(key: string): T | undefined {
  const value = cache.get(key)
  return value as T | undefined
}

export function setCached<T>(key: string, value: T, ttl?: number): void {
  cache.set(key, value, { ttl })
}

export function invalidateCache(pattern: string): void {
  const keys = Array.from(cache.keys())
  keys.forEach(key => {
    if (key.includes(pattern)) {
      cache.delete(key)
    }
  })
}

export function clearCache(): void {
  cache.clear()
}

export function getCacheStats() {
  return {
    size: cache.size,
    max: cache.max,
    calculatedSize: cache.calculatedSize,
  }
}

export { cache }
