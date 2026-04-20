/**
 * Token Configuration
 *
 * Simplified token config that uses backend as source of truth.
 * Token data is fetched dynamically from the backend API.
 *
 * This file now only contains:
 * - TypeScript interfaces
 * - Protocol constants (WMON addresses, native address)
 * - Utility functions for token operations
 *
 * For token lists and lookups, use:
 * - Client-side: useTokenRegistry hook from @/hooks/useTokenRegistry
 * - Server-side: fetchTokensFromBackend from @/lib/token-registry
 */

import { Address } from "viem"
import { NetworkKey } from "./network"

// ============================================
// TYPES & INTERFACES
// ============================================

export interface TokenInfo {
  address: Address
  symbol: string
  name: string
  decimals: number
  logoUrl?: string
  isNative?: boolean
}

// Network-specific token type
export type NetworkTokens = Record<string, TokenInfo>

// ============================================
// PROTOCOL CONSTANTS
// ============================================

// Native token address (zero address)
export const NATIVE_ADDRESS = "0x0000000000000000000000000000000000000000" as const

// WMON addresses by network
export const WMON_ADDRESSES: Record<string, Address> = {
  "monad-mainnet": "0x3bd359C1119dA7Da1D913D1C4D2B7c461115433A",
  "monad-testnet": "0x760AfE86e5de5fa0Ee542fc7B7B713e1c5425701",
  // Backward compatibility
  "monad": "0x760AfE86e5de5fa0Ee542fc7B7B713e1c5425701",
}

// Default WMON address (mainnet)
export const WMON_ADDRESS = WMON_ADDRESSES["monad-mainnet"]

// ============================================
// ESSENTIAL TOKEN CONSTANTS
// These are needed before API loads for initial render
// ============================================

// Essential tokens that are always needed (for initial state)
export const ESSENTIAL_TOKENS: Record<string, Record<string, TokenInfo>> = {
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
    // Lending Test Tokens
    tWMON2: {
      address: "0xd4dC72cFdcAcdBc76921Df85DcC356eE499D67f6",
      symbol: "tWMON2",
      name: "Test Wrapped MON v2",
      decimals: 18,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png",
    },
    tUSDC2: {
      address: "0x0e2876798e08664893e6d7DEB04fd343860c248e",
      symbol: "tUSDC2",
      name: "Test USDC v2",
      decimals: 6,
      logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/3408.png",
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
// UTILITY FUNCTIONS
// ============================================

/**
 * Get WMON address for a specific network
 */
export function getWMONAddress(network?: NetworkKey | string): Address {
  if (network && WMON_ADDRESSES[network]) {
    return WMON_ADDRESSES[network]
  }
  return WMON_ADDRESS
}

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
 * Check if token is WMON (for any network)
 */
export function isWMON(tokenOrAddress: TokenInfo | string, network?: NetworkKey | string): boolean {
  const wmonAddress = getWMONAddress(network)

  if (typeof tokenOrAddress === 'string') {
    // Check against all known WMON addresses if no network specified
    if (!network) {
      return Object.values(WMON_ADDRESSES).some(
        addr => addr.toLowerCase() === tokenOrAddress.toLowerCase()
      )
    }
    return tokenOrAddress.toLowerCase() === wmonAddress.toLowerCase()
  }

  // If it's a TokenInfo object
  if (tokenOrAddress.symbol === 'WMON') return true

  if (!network) {
    return Object.values(WMON_ADDRESSES).some(
      addr => addr.toLowerCase() === tokenOrAddress.address.toLowerCase()
    )
  }
  return tokenOrAddress.address.toLowerCase() === wmonAddress.toLowerCase()
}

/**
 * Check if token is MON or WMON (either native or wrapped)
 */
export function isMONOrWMON(tokenOrAddress: TokenInfo | string, network?: NetworkKey | string): boolean {
  return isNativeMON(tokenOrAddress) || isWMON(tokenOrAddress, network)
}

/**
 * Detect wrap/unwrap operation between MON and WMON
 * Returns 'wrap' for MON->WMON, 'unwrap' for WMON->MON, false otherwise
 */
export function detectWrapUnwrap(
  tokenIn: TokenInfo,
  tokenOut: TokenInfo,
  network?: NetworkKey | string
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
 * Get the token address to use for DEX operations
 * For native MON, returns WMON address (DEX uses WMON pairs)
 * For other tokens, returns their actual address
 */
export function getSwapAddress(token: TokenInfo, network?: NetworkKey | string): Address {
  if (isNativeMON(token)) {
    return getWMONAddress(network)
  }
  return token.address
}

/**
 * Get market data address for a token
 * MON uses WMON's market data since pairs are WMON-based
 */
export function getMarketDataAddress(address: string, network?: NetworkKey | string): string {
  if (address.toLowerCase() === NATIVE_ADDRESS.toLowerCase()) {
    return getWMONAddress(network)
  }
  return address
}

/**
 * Get market data symbol for a token
 * MON uses WMON's market data
 */
export function getMarketDataSymbol(symbol: string): string {
  return symbol === 'MON' ? 'WMON' : symbol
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
 * Parse token amount from string input
 */
export function parseTokenAmount(amount: string, decimals: number): bigint {
  const [whole, decimal = ''] = amount.split('.')
  const paddedDecimal = decimal.padEnd(decimals, '0').slice(0, decimals)
  return BigInt(whole + paddedDecimal)
}

// ============================================
// FUNCTIONS THAT USE TOKEN REGISTRY
// These are wrappers that redirect to the registry
// ============================================

// Import registry functions
import {
  getTokenByAddress as registryGetTokenByAddress,
  getTokenBySymbol as registryGetTokenBySymbol,
  getAllTokens,
  isSynced,
} from '@/lib/token-registry'

/**
 * Get token by address (case-insensitive)
 * Uses the hybrid registry that combines static + API tokens
 */
export function getTokenByAddress(address: string, network?: NetworkKey | string): TokenInfo | undefined {
  const networkKey = network || 'monad-mainnet'

  // First try registry
  const registryToken = registryGetTokenByAddress(address, networkKey)
  if (registryToken) return registryToken

  // Fallback to essential tokens before API is loaded
  const essentialTokens = ESSENTIAL_TOKENS[networkKey] || ESSENTIAL_TOKENS['monad-mainnet']
  return Object.values(essentialTokens).find(
    t => t.address.toLowerCase() === address.toLowerCase()
  )
}

/**
 * Get token by symbol (case-insensitive)
 * Uses the hybrid registry that combines static + API tokens
 */
export function getTokenBySymbol(symbol: string, network?: NetworkKey | string): TokenInfo | undefined {
  const networkKey = network || 'monad-mainnet'

  // First try registry
  const registryToken = registryGetTokenBySymbol(symbol, networkKey)
  if (registryToken) return registryToken

  // Fallback to essential tokens before API is loaded
  const essentialTokens = ESSENTIAL_TOKENS[networkKey] || ESSENTIAL_TOKENS['monad-mainnet']
  return essentialTokens[symbol.toUpperCase()]
}

/**
 * Get tokens map for a specific network
 * Uses registry if synced, otherwise returns essential tokens
 */
export function getTokensForNetwork(network: NetworkKey | string): Record<string, TokenInfo> {
  const networkKey = network || 'monad-mainnet'

  if (isSynced()) {
    const tokens = getAllTokens(networkKey)
    return tokens.reduce((acc, token) => {
      acc[token.symbol] = token
      return acc
    }, {} as Record<string, TokenInfo>)
  }

  // Fallback to essential tokens before API is loaded
  return ESSENTIAL_TOKENS[networkKey] || ESSENTIAL_TOKENS['monad-mainnet']
}

/**
 * Get token list for a specific network
 * Uses registry if synced, otherwise returns essential tokens
 */
export function getTokenListForNetwork(network: NetworkKey | string): TokenInfo[] {
  const networkKey = network || 'monad-mainnet'

  if (isSynced()) {
    return getAllTokens(networkKey)
  }

  // Fallback to essential tokens before API is loaded
  const essentialTokens = ESSENTIAL_TOKENS[networkKey] || ESSENTIAL_TOKENS['monad-mainnet']
  return Object.values(essentialTokens)
}

// ============================================
// DEPRECATED - For backward compatibility only
// ============================================

/** @deprecated Use getTokenListForNetwork instead */
export const TOKEN_LIST = Object.values(ESSENTIAL_TOKENS['monad-mainnet'])

/** @deprecated Use getTokenListForNetwork and map addresses */
export const TOKEN_ADDRESSES = Object.values(ESSENTIAL_TOKENS['monad-mainnet']).map(t => t.address)

/** @deprecated Use getTokensForNetwork instead */
export const MONAD_TOKENS = ESSENTIAL_TOKENS['monad-testnet']

/** @deprecated Use ESSENTIAL_TOKENS instead */
export const MONAD_MAINNET_TOKENS = ESSENTIAL_TOKENS['monad-mainnet']

/** @deprecated Use ESSENTIAL_TOKENS instead */
export const MONAD_TESTNET_TOKENS = ESSENTIAL_TOKENS['monad-testnet']

// Popular pairs - minimal for initial UI
export const POPULAR_PAIRS = [
  { from: "MON", to: "USDC" },
  { from: "WMON", to: "USDC" },
]

export const POPULAR_PAIRS_BY_NETWORK: Record<string, { from: string; to: string }[]> = {
  "monad-mainnet": [
    { from: "MON", to: "USDC" },
    { from: "WMON", to: "USDC" },
    { from: "WMON", to: "USDT0" },
  ],
  "monad-testnet": [
    { from: "MON", to: "USDC" },
    { from: "WMON", to: "USDC" },
  ],
}
