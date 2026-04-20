/**
 * Data normalizers for API responses
 * Converts API strings to numbers and handles null values
 */

import type { TokenMarketDataRaw, TokenMarketData } from './types'

/**
 * Normalize token market data from API
 * Converts string prices/volumes to numbers and handles nulls
 * Handles scientific notation (e.g., "4.5252061070698613e+24")
 *
 * v2.3.0: Volume from API is now in USD (industry standard - Uniswap/SushiSwap)
 * Backend calculates volumeUSD at swap time, so no conversion needed
 */
export function normalizeTokenMarketData(raw: TokenMarketDataRaw): TokenMarketData {
  // Parse price (string decimal to number in USD)
  const price = parseFloat(raw.price) || 0

  // v2.3.0: Volume is already in USD from backend (calculated at swap time)
  // No conversion needed - this is industry standard (Uniswap, SushiSwap, etc.)
  const volumeUSD = parseFloat(raw.volume) || 0

  // Parse percentage changes (string percentage to number)
  const priceChange = raw.priceChange ? parseFloat(raw.priceChange) : 0
  const volumeChange = raw.volumeChange ? parseFloat(raw.volumeChange) : 0

  // Parse marketCap and liquidity (already in USD, just parse string to number)
  const marketCap = raw.marketCap ? parseFloat(raw.marketCap) : undefined
  const liquidity = raw.liquidity ? parseFloat(raw.liquidity) : undefined

  return {
    id: raw.id,
    symbol: raw.symbol,
    name: raw.name,
    address: raw.address,
    decimals: raw.decimals,
    logo: raw.logo,
    type: raw.type,
    price,
    priceChange24h: priceChange,
    volume24h: volumeUSD, // Volume in USD
    volumeChange24h: volumeChange,
    marketCap,
    liquidity,
    swaps: raw.swaps,
    makers: raw.makers,
    security: raw.security,
    age: raw.age,
    primaryPair: raw.primaryPair, // Pass through primaryPair data from API
  }
}

// Native MON token address (zero address represents native token)
const NATIVE_MON_ADDRESS = '0x0000000000000000000000000000000000000000'

/**
 * Normalize array of token market data
 * Also filters out tokens with no trading activity
 * Industry standard: Always includes native token (MON) at the top
 */
export function normalizeTokensMarketData(
  rawTokens: TokenMarketDataRaw[],
  filterZeroVolume: boolean = true
): TokenMarketData[] {
  const normalized = rawTokens.map(normalizeTokenMarketData)

  // Filter out tokens with 0 volume (no trading activity)
  let filtered = filterZeroVolume
    ? normalized.filter(token => token.volume24h > 0 || token.price > 0)
    : normalized

  // Industry standard: Inject native MON token if not present
  // Use WMON price/data since MON and WMON are economically equivalent
  const hasNativeMON = filtered.some(t =>
    t.symbol.toUpperCase() === 'MON' && t.address === NATIVE_MON_ADDRESS
  )

  if (!hasNativeMON) {
    // Find WMON to copy price/stats from
    const wmon = filtered.find(t => t.symbol.toUpperCase() === 'WMON')

    // Create native MON entry
    const nativeMON: TokenMarketData = {
      id: -1, // Special ID for native token
      symbol: 'MON',
      name: 'Monad',
      address: NATIVE_MON_ADDRESS,
      decimals: 18,
      logo: null,
      type: 'native',
      price: wmon?.price || 0,
      priceChange24h: wmon?.priceChange24h || 0,
      volume24h: wmon?.volume24h || 0,
      volumeChange24h: wmon?.volumeChange24h || 0,
      marketCap: wmon?.marketCap,
      liquidity: wmon?.liquidity,
      swaps: wmon?.swaps || 0,
      makers: wmon?.makers || 0,
      security: 100, // Native token is always secure
      age: null,
      primaryPair: wmon?.primaryPair, // Share WMON's pair for chart
    }

    // Insert MON at the beginning (industry standard: native token first)
    filtered = [nativeMON, ...filtered]
  }

  return filtered
}

/**
 * Safe number formatter for display
 * Handles undefined/null/non-number values gracefully
 */
export function safeToFixed(value: number | undefined | null, decimals: number = 2): string {
  if (value === undefined || value === null || typeof value !== 'number' || isNaN(value)) {
    return '0.' + '0'.repeat(decimals)
  }
  return value.toFixed(decimals)
}

/**
 * Safe percentage formatter
 */
export function safePercentage(value: number | undefined | null, decimals: number = 2): string {
  const formatted = safeToFixed(value, decimals)
  return `${value && value > 0 ? '+' : ''}${formatted}%`
}

/**
 * Subscript digits for zero count display
 */
const SUBSCRIPT_DIGITS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
}

/**
 * Smart price formatter with subscript notation for small prices
 * Handles both very small prices (altcoins) and large prices
 *
 * Examples:
 * - $0.0₅22426 (very small altcoin with 5 leading zeros)
 * - $0.00345 (small with 2 leading zeros - no subscript)
 * - $1.2345 (small token)
 * - $67.89 (medium price)
 * - $318.20K (large price)
 */
export function safePrice(value: number | undefined | null): string {
  // Check for invalid types first
  if (typeof value !== 'number' || value === null || value === undefined || isNaN(value) || value === 0) {
    return '$0.00'
  }

  const absValue = Math.abs(value)

  // Very large prices: Use K/M/B formatting
  if (absValue >= 1e9) {
    return `$${(value / 1e9).toFixed(2)}B`
  }
  if (absValue >= 1e6) {
    return `$${(value / 1e6).toFixed(2)}M`
  }
  if (absValue >= 1e3) {
    return `$${(value / 1e3).toFixed(2)}K`
  }

  // Medium prices ($1 - $999): Show 2 decimals
  if (absValue >= 1) {
    return `$${value.toFixed(2)}`
  }

  // Small prices ($0.01 - $0.99): Show 4 decimals
  if (absValue >= 0.01) {
    return `$${value.toFixed(4)}`
  }

  // Very small prices (< $0.01): Use subscript notation for 3+ leading zeros
  const str = absValue.toFixed(20) // High precision to capture all digits
  const match = str.match(/^0\.(0+)([1-9]\d*)/)

  if (match) {
    const zeroCount = match[1].length
    const significantPart = match[2]

    // Only use subscript notation if there are 3+ leading zeros
    if (zeroCount >= 3) {
      // Convert zero count to subscript
      const subscriptZeros = zeroCount.toString().split('').map(d => SUBSCRIPT_DIGITS[d]).join('')
      // Take 4 significant digits
      const displayDigits = significantPart.slice(0, 4)
      return `$0.0${subscriptZeros}${displayDigits}`
    }

    // For 1-2 leading zeros, show regular decimal
    const decimals = Math.min(zeroCount + 4, 8)
    return `$${value.toFixed(decimals)}`
  }

  // Fallback: 6 decimals
  return `$${value.toFixed(6)}`
}

/**
 * Safe currency formatter with proper handling for very large numbers
 * Formats with K/M/B/T/Qa/Qn/Sx/Sp/Oc/No/Dc/Ud/Dd/Td/Qd suffixes or '--' for invalid values
 * Used for: Volume, MarketCap, Liquidity (always large values)
 *
 * Examples:
 * - $1.23K (thousand)
 * - $4.56M (million)
 * - $7.89B (billion)
 * - $1.23T (trillion)
 * - $1.05Qa (quadrillion) <- prevents scientific notation like $1.05e15
 * - $1.05Qn (quintillion)
 * - ... up to Qd (quattuordecillion 10^45)
 * - '--' for unrealistic values (>= 10^48)
 */
export function safeCurrency(value: number | undefined | null, decimals: number = 2): string {
  // Check for invalid types first
  if (typeof value !== 'number' || value === null || value === undefined || isNaN(value) || value === 0) {
    return '$0.00'
  }

  // Get absolute value for comparison
  const absValue = Math.abs(value)

  // For unrealistic numbers (>= 1e48), show as invalid data
  // These are likely errors from blockchain data (Wei overflow, etc.)
  if (absValue >= 1e48) {
    return '--'
  }

  // Format extremely large numbers with extended suffixes
  if (absValue >= 1e45) {
    return `$${(value / 1e45).toFixed(2)}Qd` // Quattuordecillion (10^45)
  }
  if (absValue >= 1e42) {
    return `$${(value / 1e42).toFixed(2)}Td` // Tredecillion (10^42)
  }
  if (absValue >= 1e39) {
    return `$${(value / 1e39).toFixed(2)}Dd` // Duodecillion (10^39)
  }
  if (absValue >= 1e36) {
    return `$${(value / 1e36).toFixed(2)}Ud` // Undecillion (10^36)
  }
  if (absValue >= 1e33) {
    return `$${(value / 1e33).toFixed(2)}Dc` // Decillion (10^33)
  }
  if (absValue >= 1e30) {
    return `$${(value / 1e30).toFixed(2)}No` // Nonillion (10^30)
  }
  if (absValue >= 1e27) {
    return `$${(value / 1e27).toFixed(2)}Oc` // Octillion (10^27)
  }
  if (absValue >= 1e24) {
    return `$${(value / 1e24).toFixed(2)}Sp` // Septillion (10^24)
  }
  if (absValue >= 1e21) {
    return `$${(value / 1e21).toFixed(2)}Sx` // Sextillion (10^21)
  }
  if (absValue >= 1e18) {
    return `$${(value / 1e18).toFixed(2)}Qn` // Quintillion (10^18)
  }
  if (absValue >= 1e15) {
    return `$${(value / 1e15).toFixed(2)}Qa` // Quadrillion (10^15)
  }
  if (absValue >= 1e12) {
    return `$${(value / 1e12).toFixed(2)}T` // Trillion
  }
  if (absValue >= 1e9) {
    return `$${(value / 1e9).toFixed(2)}B` // Billion
  }
  if (absValue >= 1e6) {
    return `$${(value / 1e6).toFixed(2)}M` // Million
  }
  if (absValue >= 1e3) {
    return `$${(value / 1e3).toFixed(2)}K` // Thousand
  }

  // For small numbers
  return `$${value.toFixed(decimals)}`
}
