/**
 * Rate Limiter for RPC Calls
 * Prevents excessive API calls using token bucket algorithm
 */

interface RateLimitConfig {
  maxRequests: number
  windowMs: number
}

interface RateLimitEntry {
  count: number
  resetTime: number
}

class RateLimiter {
  private limits: Map<string, RateLimitEntry>
  private config: RateLimitConfig

  constructor(config: RateLimitConfig = { maxRequests: 100, windowMs: 60000 }) {
    this.limits = new Map()
    this.config = config

    // Cleanup old entries every minute
    setInterval(() => this.cleanup(), 60000)
  }

  /**
   * Check if request is allowed for the given key
   */
  isAllowed(key: string): boolean {
    const now = Date.now()
    const entry = this.limits.get(key)

    // No entry or expired window - allow and create new entry
    if (!entry || now > entry.resetTime) {
      this.limits.set(key, {
        count: 1,
        resetTime: now + this.config.windowMs
      })
      return true
    }

    // Within window - check count
    if (entry.count < this.config.maxRequests) {
      entry.count++
      return true
    }

    // Rate limit exceeded
    return false
  }

  /**
   * Get remaining requests for a key
   */
  getRemaining(key: string): number {
    const now = Date.now()
    const entry = this.limits.get(key)

    if (!entry || now > entry.resetTime) {
      return this.config.maxRequests
    }

    return Math.max(0, this.config.maxRequests - entry.count)
  }

  /**
   * Get time until reset (ms)
   */
  getResetTime(key: string): number {
    const now = Date.now()
    const entry = this.limits.get(key)

    if (!entry || now > entry.resetTime) {
      return 0
    }

    return entry.resetTime - now
  }

  /**
   * Cleanup expired entries
   */
  private cleanup(): void {
    const now = Date.now()
    for (const [key, entry] of this.limits.entries()) {
      if (now > entry.resetTime) {
        this.limits.delete(key)
      }
    }
  }

  /**
   * Get stats
   */
  getStats() {
    return {
      activeKeys: this.limits.size,
      config: this.config
    }
  }
}

// Singleton instances for different rate limit tiers
// Industrial-grade approach: Keep dev close to prod for realistic testing
const isDevelopment = process.env.NODE_ENV === 'development'

export const rpcRateLimiter = new RateLimiter({
  // Development: Only slightly higher than prod for realistic testing
  // Production: Based on expected load
  maxRequests: isDevelopment ? 150 : 100,  // Only 50% higher in dev - catch issues early!
  windowMs: 60000
})

export const balanceRateLimiter = new RateLimiter({
  maxRequests: isDevelopment ? 30 : 20,  // Only 50% higher - test production conditions
  windowMs: 60000
})
