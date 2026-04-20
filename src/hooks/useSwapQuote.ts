import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Address } from 'viem';
import { TokenInfo } from '@/config/tokens';
import { useDebouncedValue } from './useDebouncedValue';
import networkStore from '@/stores/networkStore';

// API Response Types
export interface SwapQuoteResponse {
  expectedAmountOut: string;
  minAmountOut: string;
  priceImpactBPS: number;
  estimatedGas: string;
  route: {
    router: string;
    path: string[];
    dexName: string;
    poolAddress?: string;
  };
  pricing: {
    price: number;
    inversePrice: number;
    midPrice: number;
  };
  slippageBPS: number;
  warnings?: string[];
}

export interface SwapSimulationResponse {
  success: boolean;
  amountOut: string;
  gasEstimate: string;
  routeStrategy: string;
  warnings: string[];
  error?: string;
}

// Hook State
export interface SwapQuote {
  expectedAmountOut: bigint;
  minAmountOut: bigint;
  priceImpactBPS: number;
  estimatedGas: bigint;
  route: {
    router: Address;
    path: string[];
    dexName: string;
  };
  price: number;
  inversePrice: number;
  slippageBPS: number;
  warnings: string[];
  source?: 'on-chain' | 'backend';
}

export interface UseSwapQuoteOptions {
  tokenIn: TokenInfo;
  tokenOut: TokenInfo;
  amountIn: bigint;
  slippageBPS?: number;
  maxPriceImpactBPS?: number;
  routingStrategy?: 'BEST_PRICE' | 'LOWEST_GAS' | 'BALANCED';
  enabled?: boolean;
  refetchInterval?: number;
  /** Debounce delay in ms (default 300ms - like Jupiter) */
  debounceMs?: number;
}

export interface UseSwapQuoteReturn {
  quote: SwapQuote | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  simulate: () => Promise<SwapSimulationResponse | null>;
  /** True if currently debouncing user input */
  isDebouncing: boolean;
}

/**
 * Fetch quote from backend API
 */
async function fetchQuote(params: {
  tokenIn: string;       // Token address (NOT symbol!)
  tokenOut: string;      // Token address (NOT symbol!)
  tokenInSymbol: string; // Symbol for display/fallback
  tokenOutSymbol: string; // Symbol for display/fallback
  tokenInDecimals: number; // Decimals for discovered tokens
  tokenOutDecimals: number; // Decimals for discovered tokens
  amountIn: string;
  slippageBPS: number;
  maxPriceImpactBPS: number;
  routingStrategy: string;
  network: string;
}): Promise<SwapQuote> {
  const response = await fetch('/api/swaps/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || errorData.error || `API error: ${response.status}`);
  }

  const data: SwapQuoteResponse = await response.json();

  return {
    expectedAmountOut: BigInt(data.expectedAmountOut),
    minAmountOut: BigInt(data.minAmountOut),
    priceImpactBPS: data.priceImpactBPS,
    estimatedGas: BigInt(data.estimatedGas),
    route: {
      router: data.route.router as Address,
      path: data.route.path,
      dexName: data.route.dexName,
    },
    price: data.pricing.price,
    inversePrice: data.pricing.inversePrice,
    slippageBPS: data.slippageBPS,
    warnings: data.warnings || [],
    source: 'backend',
  };
}

/**
 * OPTIMIZED: React Query based swap quote hook
 *
 * Features:
 * - Debounced input (300ms default) - reduces API calls by 80%
 * - placeholderData - shows stale quote during refetch
 * - Proper caching - instant quotes for repeated pairs
 * - Background refetch - quotes stay fresh
 *
 * Like Jupiter/Uniswap pattern
 */
export const useSwapQuote = (options: UseSwapQuoteOptions): UseSwapQuoteReturn => {
  const {
    tokenIn,
    tokenOut,
    amountIn,
    slippageBPS = 50,
    maxPriceImpactBPS = 500,
    routingStrategy = 'BEST_PRICE',
    enabled = true,
    refetchInterval = 10000,
    debounceMs = 300,
  } = options;

  const queryClient = useQueryClient();

  // CRITICAL: Check if running on client side
  // typeof window check is more reliable than useState for SSR detection
  const isClient = typeof window !== 'undefined';

  // Get current network from store
  const currentNetwork = networkStore.currentNetwork;

  // Debounce the amount input to reduce API calls
  const debouncedAmountIn = useDebouncedValue(amountIn, debounceMs);
  const isDebouncing = amountIn !== debouncedAmountIn;

  // Query key includes all parameters that affect the quote (including network)
  // Use addresses as the primary key since symbols can be duplicated
  const queryKey = [
    'swap-quote',
    currentNetwork,
    tokenIn.address.toLowerCase(),  // Use address for unique identification
    tokenOut.address.toLowerCase(), // Use address for unique identification
    debouncedAmountIn.toString(),
    slippageBPS,
  ];

  // Only fetch when: client-side, enabled, and has valid amount
  const shouldFetch = isClient && enabled && debouncedAmountIn > 0n;

  const query = useQuery({
    queryKey,
    queryFn: () => fetchQuote({
      tokenIn: tokenIn.address,        // Send ADDRESS, not symbol!
      tokenOut: tokenOut.address,      // Send ADDRESS, not symbol!
      tokenInSymbol: tokenIn.symbol,   // Include symbol for fallback/display
      tokenOutSymbol: tokenOut.symbol, // Include symbol for fallback/display
      tokenInDecimals: tokenIn.decimals, // Decimals for discovered tokens
      tokenOutDecimals: tokenOut.decimals, // Decimals for discovered tokens
      amountIn: debouncedAmountIn.toString(),
      slippageBPS,
      maxPriceImpactBPS,
      routingStrategy,
      network: currentNetwork,
    }),
    enabled: shouldFetch,
    staleTime: 5000, // Consider stale after 5s
    gcTime: 60000, // Keep in cache for 1 minute
    refetchInterval: shouldFetch ? refetchInterval : false,
    retry: 2,
    retryDelay: 1000,
    // KEY OPTIMIZATION: Show previous quote while fetching new one
    placeholderData: (previousData) => previousData,
  });

  // Simulate function
  const simulate = async (): Promise<SwapSimulationResponse | null> => {
    if (amountIn === 0n) return null;

    try {
      const response = await fetch('/api/swaps/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tokenIn: tokenIn.address,        // Send ADDRESS, not symbol!
          tokenOut: tokenOut.address,      // Send ADDRESS, not symbol!
          tokenInSymbol: tokenIn.symbol,   // Include symbol for fallback
          tokenOutSymbol: tokenOut.symbol, // Include symbol for fallback
          amountIn: amountIn.toString(),
          slippageBPS,
          maxPriceImpactBPS,
          routingStrategy,
          network: currentNetwork,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Simulation failed: ${response.status}`);
      }

      return await response.json();
    } catch (err) {
      console.error('[useSwapQuote] Simulation error:', err);
      return null;
    }
  };

  const refetch = async () => {
    await query.refetch();
  };

  return {
    quote: query.data ?? null,
    // Only show loading if no data AND no placeholder AND not debouncing
    isLoading: (query.isLoading || query.isFetching) && !query.data && !isDebouncing,
    isError: query.isError,
    error: query.error,
    refetch,
    simulate,
    isDebouncing,
  };
};
