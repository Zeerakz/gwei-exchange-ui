/**
 * Hybrid Token Registry
 *
 * Single source of truth for token data.
 * - Client-side: syncs from React Query (useTokensMarket)
 * - Server-side: fetches directly from backend API
 *
 * Essential tokens are included as fallback for initial render
 * before API data is available.
 */

import type { Address } from "viem"

// ============================================
// TYPES (avoid circular import from tokens.ts)
// ============================================

export interface TokenInfo {
  address: Address
  symbol: string
  name: string
  decimals: number
  logoUrl?: string
  isNative?: boolean
}

// API response type (from backend)
export interface TokenMarketDataRaw {
  id: number
  symbol: string
  name: string
  address: string
  decimals: number
  logo: string | null
  type: string
  price: string
  priceChange: string | null
  volume: string
  volumeChange: string | null
  marketCap: string | null
  liquidity: string | null
  swaps: number
  makers: number
  security: number | null
  age: number | null
}

// ============================================
// CONSTANTS
// ============================================

export const NATIVE_ADDRESS = "0x0000000000000000000000000000000000000000" as const

export const WMON_ADDRESSES: Record<string, Address> = {
  "monad-mainnet": "0x3bd359C1119dA7Da1D913D1C4D2B7c461115433A",
  "monad-testnet": "0x760AfE86e5de5fa0Ee542fc7B7B713e1c5425701",
  "monad": "0x760AfE86e5de5fa0Ee542fc7B7B713e1c5425701",
}

// Essential tokens - minimal set for initial render
const ESSENTIAL_TOKENS: Record<string, Record<string, TokenInfo>> = {
  "monad-mainnet": {
    MON: {
      address: "0x0000000000000000000000000000000000000000",
      symbol: "MON",
      name: "MONAD",
      decimals: 18,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png",
      isNative: true,
    },
    WMON: {
      address: "0x3bd359C1119dA7Da1D913D1C4D2B7c461115433A",
      symbol: "WMON",
      name: "Wrapped Monad",
      decimals: 18,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png",
    },
    USDC: {
      address: "0x754704Bc059F8C67012fEd69BC8A327a5aafb603",
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/3408.png",
    },
    USDT0: {
      address: "0xe7cd86e13AC4309349F30B3435a9d337750fC82D",
      symbol: "USDT0",
      name: "Tether USD",
      decimals: 6,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/825.png",
    },
  },
  "monad-testnet": {
    MON: {
      address: "0x0000000000000000000000000000000000000000",
      symbol: "MON",
      name: "MONAD",
      decimals: 18,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png",
      isNative: true,
    },
    WMON: {
      address: "0x760AfE86e5de5fa0Ee542fc7B7B713e1c5425701",
      symbol: "WMON",
      name: "Wrapped Monad",
      decimals: 18,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png",
    },
    USDC: {
      address: "0xf817257fed379853cDe0fa4F97AB987181B1E5Ea",
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/3408.png",
    },
    USDT: {
      address: "0x88b8E2161DEDC77EF4ab7585569D2415a1C1055D",
      symbol: "USDT",
      name: "Tether USD",
      decimals: 6,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/825.png",
    },
  },
}

// ============================================
// IN-MEMORY CACHE
// ============================================

// Token cache per network
const tokenCache: Record<string, Map<string, TokenInfo>> = {}

// Track sync status
let lastSyncTimestamp = 0

/**
 * Initialize cache for a network with essential tokens
 */
function initializeCache(network: string): Map<string, TokenInfo> {
  if (!tokenCache[network]) {
    const essentialTokens = ESSENTIAL_TOKENS[network] || ESSENTIAL_TOKENS['monad-mainnet']
    const cache = new Map<string, TokenInfo>()

    for (const token of Object.values(essentialTokens)) {
      cache.set(token.address.toLowerCase(), token)
    }

    tokenCache[network] = cache
  }
  return tokenCache[network]
}

// ============================================
// SYNC FROM API (Client-side via React Query)
// ============================================

/**
 * Sync tokens from API response into the registry
 * Called automatically by useTokensMarket hook
 */
export function syncTokensFromAPI(
  tokens: TokenMarketDataRaw[],
  network: string = 'monad-mainnet'
): void {
  const cache = initializeCache(network)
  const essentialTokens = ESSENTIAL_TOKENS[network] || ESSENTIAL_TOKENS['monad-mainnet']

  for (const apiToken of tokens) {
    const address = apiToken.address.toLowerCase()
    const existing = cache.get(address)

    // Check if this is an essential token (for logo preservation AND correct decimals)
    const essentialToken = Object.values(essentialTokens).find(
      t => t.address.toLowerCase() === address
    )

    // IMPORTANT: Use essential token decimals if available (backend may have wrong decimals)
    // This fixes USDC showing 0 balance because backend returns decimals=18 instead of 6
    const correctDecimals = essentialToken?.decimals ?? apiToken.decimals

    // Log warning if backend decimals differ from known correct decimals
    if (essentialToken && essentialToken.decimals !== apiToken.decimals) {
      console.warn(`[TokenRegistry] Decimals mismatch for ${apiToken.symbol}: backend=${apiToken.decimals}, correct=${essentialToken.decimals}`)
    }

    const tokenInfo: TokenInfo = {
      address: apiToken.address as Address,
      symbol: apiToken.symbol,
      name: apiToken.name,
      decimals: correctDecimals,
      // Prefer: API logo -> existing logo -> essential token logo
      logoUrl: apiToken.logo || existing?.logoUrl || essentialToken?.logoUrl || undefined,
      isNative: address === NATIVE_ADDRESS.toLowerCase(),
    }

    cache.set(address, tokenInfo)
  }

  lastSyncTimestamp = Date.now()
}

// ============================================
// SERVER-SIDE FETCH (for API routes)
// ============================================

// Backend API URL
const BACKEND_API_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://api.gwei.exchange'

// Server-side cache with TTL
let serverCacheTimestamp = 0
const SERVER_CACHE_TTL = 60 * 1000 // 1 minute

/**
 * Fetch tokens from backend API (server-side)
 * Use this in API routes instead of client-side registry
 */
export async function fetchTokensFromBackend(
  network: string = 'monad-mainnet',
  limit: number = 100
): Promise<TokenInfo[]> {
  // Check server-side cache
  const cache = initializeCache(network)
  if (serverCacheTimestamp > 0 && Date.now() - serverCacheTimestamp < SERVER_CACHE_TTL) {
    return Array.from(cache.values())
  }

  try {
    const response = await fetch(
      `${BACKEND_API_URL}/api/tokens/list?limit=${limit}&sortBy=volume&order=desc`,
      {
        headers: { 'Accept': 'application/json' },
        next: { revalidate: 60 } // Next.js cache for 60s
      }
    )

    if (!response.ok) {
      console.warn(`[TokenRegistry] Backend fetch failed: ${response.status}`)
      return Array.from(cache.values())
    }

    const data = await response.json()

    if (data.success && data.data?.tokens) {
      syncTokensFromAPI(data.data.tokens, network)
      serverCacheTimestamp = Date.now()
    }

    return Array.from(cache.values())
  } catch (error) {
    console.error('[TokenRegistry] Backend fetch error:', error)
    return Array.from(cache.values())
  }
}

// ============================================
// LOOKUP FUNCTIONS
// ============================================

/**
 * Get token by address (case-insensitive)
 */
export function getTokenByAddress(
  address: string,
  network: string = 'monad-mainnet'
): TokenInfo | undefined {
  const cache = initializeCache(network)
  return cache.get(address.toLowerCase())
}

/**
 * Get token by symbol (case-insensitive)
 */
export function getTokenBySymbol(
  symbol: string,
  network: string = 'monad-mainnet'
): TokenInfo | undefined {
  const cache = initializeCache(network)
  const upperSymbol = symbol.toUpperCase()

  for (const token of cache.values()) {
    if (token.symbol.toUpperCase() === upperSymbol) {
      return token
    }
  }

  return undefined
}

/**
 * Get all tokens for a network
 */
export function getAllTokens(
  network: string = 'monad-mainnet'
): TokenInfo[] {
  const cache = initializeCache(network)
  return Array.from(cache.values())
}

/**
 * Get token count for a network
 */
export function getTokenCount(
  network: string = 'monad-mainnet'
): number {
  const cache = initializeCache(network)
  return cache.size
}

/**
 * Check if a token exists in the registry
 */
export function hasToken(
  address: string,
  network: string = 'monad-mainnet'
): boolean {
  const cache = initializeCache(network)
  return cache.has(address.toLowerCase())
}

/**
 * Get last sync timestamp
 */
export function getLastSyncTimestamp(): number {
  return lastSyncTimestamp
}

/**
 * Check if registry has been synced with backend
 */
export function isSynced(): boolean {
  return lastSyncTimestamp > 0
}

/**
 * Clear cache for a network
 */
export function clearCache(network?: string): void {
  if (network) {
    delete tokenCache[network]
  } else {
    Object.keys(tokenCache).forEach(key => delete tokenCache[key])
  }
  lastSyncTimestamp = 0
  serverCacheTimestamp = 0
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Check if token is native MON
 */
export function isNativeMON(tokenOrAddress: TokenInfo | string): boolean {
  if (typeof tokenOrAddress === 'string') {
    return tokenOrAddress.toLowerCase() === NATIVE_ADDRESS.toLowerCase()
  }
  return tokenOrAddress.isNative === true ||
         tokenOrAddress.address.toLowerCase() === NATIVE_ADDRESS.toLowerCase()
}

/**
 * Check if token is WMON
 */
export function isWMON(tokenOrAddress: TokenInfo | string, network?: string): boolean {
  const wmonAddress = WMON_ADDRESSES[network || 'monad-mainnet'] || WMON_ADDRESSES['monad-mainnet']

  if (typeof tokenOrAddress === 'string') {
    if (!network) {
      return Object.values(WMON_ADDRESSES).some(
        addr => addr.toLowerCase() === tokenOrAddress.toLowerCase()
      )
    }
    return tokenOrAddress.toLowerCase() === wmonAddress.toLowerCase()
  }

  if (tokenOrAddress.symbol === 'WMON') return true

  if (!network) {
    return Object.values(WMON_ADDRESSES).some(
      addr => addr.toLowerCase() === tokenOrAddress.address.toLowerCase()
    )
  }
  return tokenOrAddress.address.toLowerCase() === wmonAddress.toLowerCase()
}

/**
 * Check if token is MON or WMON
 */
export function isMONOrWMON(tokenOrAddress: TokenInfo | string, network?: string): boolean {
  return isNativeMON(tokenOrAddress) || isWMON(tokenOrAddress, network)
}

/**
 * Get WMON address for a network
 */
export function getWMONAddress(network?: string): Address {
  return WMON_ADDRESSES[network || 'monad-mainnet'] || WMON_ADDRESSES['monad-mainnet']
}

/**
 * Get swap address (converts MON to WMON)
 */
export function getSwapAddress(token: TokenInfo, network?: string): Address {
  if (isNativeMON(token)) {
    return getWMONAddress(network)
  }
  return token.address
}

/**
 * Get market data address (MON uses WMON data)
 */
export function getMarketDataAddress(address: string, network?: string): string {
  if (address.toLowerCase() === NATIVE_ADDRESS.toLowerCase()) {
    return getWMONAddress(network)
  }
  return address
}

/**
 * Get market data symbol (MON uses WMON data)
 */
export function getMarketDataSymbol(symbol: string): string {
  return symbol === 'MON' ? 'WMON' : symbol
}

/**
 * Detect wrap/unwrap operation
 */
export function detectWrapUnwrap(
  tokenIn: TokenInfo,
  tokenOut: TokenInfo,
  network?: string
): 'wrap' | 'unwrap' | false {
  const isTokenInMON = isNativeMON(tokenIn)
  const isTokenOutMON = isNativeMON(tokenOut)
  const isTokenInWMON = isWMON(tokenIn, network)
  const isTokenOutWMON = isWMON(tokenOut, network)

  if (isTokenInMON && isTokenOutWMON) return 'wrap'
  if (isTokenInWMON && isTokenOutMON) return 'unwrap'
  return false
}

/**
 * Format token amount for display
 */
export function formatTokenAmount(amount: bigint, decimals: number, displayDecimals: number = 4): string {
  const divisor = BigInt(10 ** decimals)
  const quotient = amount / divisor
  const remainder = amount % divisor

  if (remainder === 0n) {
    return quotient.toString()
  }

  const decimalString = remainder.toString().padStart(decimals, '0')
  const trimmedDecimals = decimalString.slice(0, displayDecimals).replace(/0+$/, '')

  if (trimmedDecimals === '') {
    return quotient.toString()
  }

  return `${quotient}.${trimmedDecimals}`
}

/**
 * Parse token amount from string
 */
export function parseTokenAmount(amount: string, decimals: number): bigint {
  const [whole, decimal = ''] = amount.split('.')
  const paddedDecimal = decimal.padEnd(decimals, '0').slice(0, decimals)
  return BigInt(whole + paddedDecimal)
}
