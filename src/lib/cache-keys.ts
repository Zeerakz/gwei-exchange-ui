export const CACHE_KEYS = {
  balances: (address: string) => `balances:${address}`,
  transactions: (address: string, page?: number) => page ? `transactions:${address}:${page}` : `transactions:${address}`,
  portfolio: (address: string) => `portfolio:${address}`,
  marketData: () => 'market:all',
  spotPair: (symbol: string) => `spot:${symbol}`,
  lendingMarket: () => 'lending:all',
  lendingPair: (symbol: string) => `lending:${symbol}`,
  swapQuote: (tokenIn: string, tokenOut: string, amountIn: string, slippageBPS: number) =>
    `swap:quote:${tokenIn}:${tokenOut}:${amountIn}:${slippageBPS}`,
  tokenMetadata: (address: string) => `token:metadata:${address.toLowerCase()}`,
} as const

export const CACHE_TTL = {
  balances: 30 * 1000, // 30 seconds
  transactions: 60 * 1000, // 1 minute
  portfolio: 30 * 1000, // 30 seconds
  marketData: 10 * 1000, // 10 seconds (highly dynamic)
  spotPair: 5 * 1000, // 5 seconds (real-time trading)
  lendingMarket: 30 * 1000, // 30 seconds
  lendingPair: 30 * 1000, // 30 seconds
  tokenMetadata: 5 * 60 * 1000, // 5 minutes (social data changes infrequently)
} as const
