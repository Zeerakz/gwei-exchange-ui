/**
 * Shared Utility Functions
 * Eliminates code duplication across components
 */

import { DEFAULT_TOKEN_IMAGE } from "../constants"

/**
 * Get coin icon from getCoinIcon utility or fallback
 * Safely handles image loading errors
 */
export function getImageSrc(symbol: string, customGetter?: (symbol: string) => string): string {
  if (customGetter) {
    return customGetter(symbol)
  }
  return DEFAULT_TOKEN_IMAGE
}

/**
 * Handle image load errors - sets fallback image
 */
export function handleImageError(e: React.SyntheticEvent<HTMLImageElement>, fallbackSrc?: string) {
  e.currentTarget.src = fallbackSrc || DEFAULT_TOKEN_IMAGE
}

/**
 * Format PNL value with color class
 */
export function getPnlColorClass(value: string): string {
  return value.startsWith('+') ? 'text-green-500' : 'text-red-500'
}

/**
 * Format timestamp to locale string
 */
export function formatTime(timestamp: string | number): string {
  return new Date(timestamp).toLocaleTimeString()
}

export function formatDateTime(timestamp: string | number): string {
  return new Date(timestamp).toLocaleString()
}
