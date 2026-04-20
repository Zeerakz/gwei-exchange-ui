/**
 * Type-safe API client for api.gwei.exchange
 * Industrial standard with retry logic, error handling, and rate limiting
 */

import type { APIResponse, PaginatedResponse } from './types'

// ============================================================================
// Configuration
// ============================================================================

// SECURITY: Use internal Next.js API routes (proxy) instead of direct external API
// This hides API keys and provides server-side caching
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || (
  typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
)

const DEFAULT_CONFIG = {
  timeout: 10000, // 10s
  retries: 3,
  retryDelay: 1000, // 1s
  rateLimit: {
    maxRequests: 60,
    window: 60000, // 1 minute
  },
}

// ============================================================================
// Custom Errors
// ============================================================================

export class APIError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public response?: unknown
  ) {
    super(message)
    this.name = 'APIError'
  }
}

export class RateLimitError extends APIError {
  constructor(
    public retryAfter: number,
    public remaining: number
  ) {
    super(`Rate limit exceeded. Retry after ${retryAfter}ms`, 429)
    this.name = 'RateLimitError'
  }
}

export class NetworkError extends APIError {
  constructor(message: string) {
    super(message, 0)
    this.name = 'NetworkError'
  }
}

// ============================================================================
// Rate Limiter
// ============================================================================

class RateLimiter {
  private requests: number[] = []

  canMakeRequest(): boolean {
    const now = Date.now()
    const window = DEFAULT_CONFIG.rateLimit.window

    // Remove old requests outside the window
    this.requests = this.requests.filter((time) => now - time < window)

    return this.requests.length < DEFAULT_CONFIG.rateLimit.maxRequests
  }

  addRequest(): void {
    this.requests.push(Date.now())
  }

  getRemainingRequests(): number {
    const now = Date.now()
    const window = DEFAULT_CONFIG.rateLimit.window
    this.requests = this.requests.filter((time) => now - time < window)
    return DEFAULT_CONFIG.rateLimit.maxRequests - this.requests.length
  }
}

const rateLimiter = new RateLimiter()

// ============================================================================
// Retry Logic with Exponential Backoff
// ============================================================================

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries = DEFAULT_CONFIG.retries,
  delay = DEFAULT_CONFIG.retryDelay
): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    if (retries <= 0) throw error

    // Don't retry on client errors (4xx except 429)
    if (error instanceof APIError && error.statusCode) {
      if (error.statusCode >= 400 && error.statusCode < 500 && error.statusCode !== 429) {
        throw error
      }
    }

    // Exponential backoff
    await sleep(delay)
    return retryWithBackoff(fn, retries - 1, delay * 2)
  }
}

// ============================================================================
// Fetch Wrapper
// ============================================================================

interface RequestOptions extends RequestInit {
  timeout?: number
  retries?: number
  params?: Record<string, string | number | boolean | undefined>
}

async function fetchWithTimeout(
  url: string,
  options: RequestOptions = {}
): Promise<Response> {
  const { timeout = DEFAULT_CONFIG.timeout, ...fetchOptions } = options

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
    })
    clearTimeout(timeoutId)
    return response
  } catch (error) {
    clearTimeout(timeoutId)
    if ((error as Error).name === 'AbortError') {
      throw new NetworkError('Request timeout')
    }
    throw new NetworkError((error as Error).message)
  }
}

// ============================================================================
// Main API Client
// ============================================================================

class APIClient {
  private baseURL: string

  constructor(baseURL: string = API_BASE_URL) {
    this.baseURL = baseURL
  }

  private buildURL(path: string, params?: Record<string, string | number | boolean | undefined>): string {
    const url = new URL(path, this.baseURL)

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value))
        }
      })
    }

    return url.toString()
  }

  private async request<T>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    // Rate limiting check
    if (!rateLimiter.canMakeRequest()) {
      const remaining = rateLimiter.getRemainingRequests()
      throw new RateLimitError(DEFAULT_CONFIG.rateLimit.window, remaining)
    }

    const { params, retries, ...fetchOptions } = options
    const url = this.buildURL(path, params)

    const makeRequest = async (): Promise<T> => {
      rateLimiter.addRequest()

      const response = await fetchWithTimeout(url, {
        ...fetchOptions,
        headers: {
          'Content-Type': 'application/json',
          ...fetchOptions.headers,
        },
      })

      // Handle rate limiting from server
      const rateLimit = {
        limit: response.headers.get('X-RateLimit-Limit'),
        remaining: response.headers.get('X-RateLimit-Remaining'),
        reset: response.headers.get('X-RateLimit-Reset'),
      }

      if (response.status === 429) {
        const retryAfter = parseInt(rateLimit.reset || '60000', 10)
        const remaining = parseInt(rateLimit.remaining || '0', 10)
        throw new RateLimitError(retryAfter, remaining)
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new APIError(
          errorData.error || `HTTP ${response.status}: ${response.statusText}`,
          response.status,
          errorData
        )
      }

      return response.json()
    }

    return retryWithBackoff(makeRequest, retries)
  }

  // ============================================================================
  // HTTP Methods
  // ============================================================================

  async get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' })
  }

  async post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' })
  }

  // ============================================================================
  // Response Unwrappers
  // ============================================================================

  async getUnwrapped<T>(path: string, options?: RequestOptions): Promise<T> {
    const response = await this.get<APIResponse<T>>(path, options)
    if (!response.success) {
      throw new APIError(response.error || 'Request failed')
    }
    return response.data
  }

  async getPaginated<T>(path: string, options?: RequestOptions): Promise<PaginatedResponse<T>> {
    return this.get<PaginatedResponse<T>>(path, options)
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

export const apiClient = new APIClient()

// Export for testing or custom instances
export { APIClient }
