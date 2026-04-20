import { useState, useEffect } from 'react'

/**
 * Hook to debounce a value by a specified delay
 * Used to prevent excessive API calls when user is typing
 *
 * @param value - The value to debounce
 * @param delay - Delay in milliseconds (default 500ms like Uniswap)
 * @returns The debounced value
 *
 * @example
 * const debouncedAmount = useDebouncedValue(amount, 500)
 * // debouncedAmount updates 500ms after amount stops changing
 */
export function useDebouncedValue<T>(value: T, delay: number = 500): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value)

  useEffect(() => {
    // Set up a timer to update the debounced value
    const handler = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    // Cleanup: cancel the timeout if value changes before delay completes
    return () => {
      clearTimeout(handler)
    }
  }, [value, delay])

  return debouncedValue
}

/**
 * Hook to check if a value is currently being debounced
 * Useful for showing "typing..." indicators
 */
export function useIsDebouncing<T>(value: T, debouncedValue: T): boolean {
  return value !== debouncedValue
}
