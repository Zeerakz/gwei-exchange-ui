/**
 * Balance Cache System
 * Industrial-grade caching with TTL and memory management
 */

import { Address } from "viem"

interface CacheEntry<T> {
  data: T
  timestamp: number
  ttl: number
}

class BalanceCache {
  private cache: Map<string, CacheEntry<any>>
  private maxSize: number
  private defaultTTL: number

  constructor(maxSize = 1000, defaultTTL = 30000) { // 30 seconds default
    this.cache = new Map()
    this.maxSize = maxSize
    this.defaultTTL = defaultTTL
  }

  /**
   * Generate cache key from address and token
   */
  private getCacheKey(userAddress: Address, tokenAddress: Address): string {
    return `${userAddress.toLowerCase()}-${tokenAddress.toLowerCase()}`
  }

  /**
   * Get cached balance if exists and not expired
   */
  get(userAddress: Address, tokenAddress: Address): bigint | null {
    const key = this.getCacheKey(userAddress, tokenAddress)
    const entry = this.cache.get(key)

    if (!entry) {
      return null
    }

    // Check if expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key)
      return null
    }

    return entry.data
  }

  /**
   * Set balance in cache
   */
  set(userAddress: Address, tokenAddress: Address, balance: bigint, ttl?: number): void {
    // Enforce max size - evict oldest entries if needed
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value
      if (oldestKey) {
        this.cache.delete(oldestKey)
      }
    }

    const key = this.getCacheKey(userAddress, tokenAddress)
    this.cache.set(key, {
      data: balance,
      timestamp: Date.now(),
      ttl: ttl || this.defaultTTL
    })
  }

  /**
   * Invalidate all cache entries for a user
   */
  invalidateUser(userAddress: Address): void {
    const prefix = userAddress.toLowerCase()
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key)
      }
    }
  }

  /**
   * Clear all cache
   */
  clear(): void {
    this.cache.clear()
  }

  /**
   * Get cache stats
   */
  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      defaultTTL: this.defaultTTL
    }
  }
}

// Singleton instance
export const balanceCache = new BalanceCache()
