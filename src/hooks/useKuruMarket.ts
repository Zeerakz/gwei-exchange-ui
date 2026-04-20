import { useQuery } from '@tanstack/react-query';

export interface KuruMarketParams {
  pricePrecision: number;
  sizePrecision: number;
  baseAssetAddress: string;
  baseAssetDecimals: number;
  quoteAssetAddress: string;
  quoteAssetDecimals: number;
  tickSize: number;
  minSize: number;
  maxSize: number;
}

export interface KuruMarketData {
  marketAddress: string | null;
  baseSymbol: string;
  quoteSymbol: string;
  bestBid: number;
  bestAsk: number;
  midPrice: number;
  spread: number;
  source: string;
  marketParams: KuruMarketParams | null;
}

interface UseKuruMarketOptions {
  baseSymbol: string;
  quoteSymbol?: string; // Optional - defaults to MON
  enabled?: boolean;
}

/**
 * Fetch Kuru market data including market address for a token pair
 */
async function fetchKuruMarket(baseSymbol: string, quoteSymbol?: string): Promise<KuruMarketData> {
  // Build query - either specific pair or just base symbol
  const query = quoteSymbol
    ? `pair=${baseSymbol}/${quoteSymbol}`
    : `symbol=${baseSymbol}`;

  const response = await fetch(`/api/orderbook?${query}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch market data: ${response.statusText}`);
  }

  const result = await response.json();

  return {
    marketAddress: result.marketAddress || null,
    baseSymbol: baseSymbol,
    quoteSymbol: quoteSymbol || result.pair?.split('/')[1] || 'MON',
    bestBid: result.bestBid || 0,
    bestAsk: result.bestAsk || 0,
    midPrice: result.midPrice || 0,
    spread: result.spread || 0,
    source: result.source || 'none',
    marketParams: result.marketParams || null,
  };
}

/**
 * Hook to fetch Kuru market data for a token pair
 * Returns market address needed for limit orders
 */
export function useKuruMarket({
  baseSymbol,
  quoteSymbol,
  enabled = true,
}: UseKuruMarketOptions) {
  return useQuery({
    queryKey: ['kuru-market', baseSymbol, quoteSymbol],
    queryFn: () => fetchKuruMarket(baseSymbol, quoteSymbol),
    staleTime: 5 * 60 * 1000, // Consider data stale after 5 minutes (market addresses don't change often)
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    refetchInterval: false, // Don't auto-refetch - market addresses are static
    refetchOnWindowFocus: false, // Don't refetch on focus
    refetchOnMount: false, // Don't refetch if data exists
    enabled: enabled && !!baseSymbol,
    retry: 1, // Only retry once
  });
}
