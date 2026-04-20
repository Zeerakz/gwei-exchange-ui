// app/api/market/route.ts (Next.js 14 app dir)
import type { NextRequest } from "next/server"
import { TOKEN_LIST, MONAD_TOKENS, isNativeMON, isWMON, WMON_ADDRESS } from "@/config/tokens"
import { getCoinIcon } from "@/utils/portfolioData"
import { getCached, setCached } from "@/lib/cache"
import { CACHE_KEYS, CACHE_TTL } from "@/lib/cache-keys"

// Disable Next.js default static caching for this route
export const dynamic = 'force-dynamic'  // always execute on every request (no ISR)
export const revalidate = 0

// Helper function to generate random price changes
function generateRandomPriceChange(): string {
  const isPositive = Math.random() > 0.3 // 70% chance of positive change
  const change = (Math.random() * 15).toFixed(2) // Random change between 0-15%
  return isPositive ? `+${change}%` : `-${change}%`
}

// Helper function to generate random volume
function generateRandomVolume(symbol: string): string {
  const volume = (Math.random() * 50000 + 1000).toFixed(0)
  return `${volume} ${symbol}`
}

// Helper function to generate random price
function generateRandomPrice(): string {
  const price = (Math.random() * 100000).toFixed(2);
  return `$${price}`;
}

// Helper function to generate random liquidity as numeric value
function generateRandomLiquidity(): string {
  const liquidity = (Math.random() * 100000).toFixed(2);
  return `$${liquidity}`;
}

export async function GET(req: NextRequest) {
  // Check cache first
  const cacheKey = CACHE_KEYS.marketData()
  const cached = getCached(cacheKey)

  if (cached) {
    return new Response(JSON.stringify(cached), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "X-Cache-Status": "HIT",
        "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20",
      },
    })
  }

  // Generate shared market data for MON/WMON (they share the same market data)
  // This is cached so MON and WMON get identical values
  const monWmonMarketData = {
    price: generateRandomPrice(),
    priceChange: generateRandomPriceChange(),
    volume: generateRandomVolume('MON'),
    volumeChange: generateRandomPriceChange(),
    marketCap: "$50M",
    liquidity: generateRandomLiquidity(),
    swaps: "8K",
    makers: "150",
    security: "High",
    age: "2 years",
    type: "trending",
  };

  // Generate market data for all tokens
  // MON and WMON share the same market data (MON uses WMON's pairs on DEX)
  const data = TOKEN_LIST.map(token => {
    const isMONToken = isNativeMON(token);
    const isWMONToken = isWMON(token);
    const useMonWmonData = isMONToken || isWMONToken;

    return {
      name: token.name,
      symbol: token.symbol,
      logo: getCoinIcon(token.symbol),
      // MON and WMON share the same market data
      price: useMonWmonData ? monWmonMarketData.price : generateRandomPrice(),
      priceChange: useMonWmonData ? monWmonMarketData.priceChange : generateRandomPriceChange(),
      volume: useMonWmonData ? monWmonMarketData.volume : generateRandomVolume(token.symbol),
      volumeChange: useMonWmonData ? monWmonMarketData.volumeChange : generateRandomPriceChange(),
      marketCap: useMonWmonData ? monWmonMarketData.marketCap :
                 token.symbol === 'USDC' ? "$20M" :
                 token.symbol === 'USDT' ? "$15M" : "$5M",
      liquidity: useMonWmonData ? monWmonMarketData.liquidity : generateRandomLiquidity(),
      swaps: useMonWmonData ? monWmonMarketData.swaps :
             token.symbol === 'USDC' ? "6K" :
             token.symbol === 'USDT' ? "5K" :
             Math.floor(Math.random() * 3000 + 500).toString(),
      makers: useMonWmonData ? monWmonMarketData.makers :
              token.symbol === 'USDC' ? "120" :
              Math.floor(Math.random() * 100 + 20).toString(),
      security: useMonWmonData ? monWmonMarketData.security :
                token.symbol === 'USDC' || token.symbol === 'USDT' ? "High" : "Medium",
      age: useMonWmonData ? monWmonMarketData.age :
           token.symbol === 'USDC' ? "3 years" : "1 year",
      type: useMonWmonData ? monWmonMarketData.type :
            token.symbol === 'USDC' || token.symbol === 'USDT' ? "trending" : "new",
      id: token.symbol,
      address: token.address,
      decimals: token.decimals,
      // Internal reference: for MON, store WMON address for chart/market data lookup
      _marketDataAddress: isMONToken ? WMON_ADDRESS : token.address,
      isNative: isMONToken,
    };
  });

  // Cache the response
  setCached(cacheKey, data, CACHE_TTL.marketData)

  // Return the real Monad token data
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "X-Cache-Status": "MISS",
      "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20",
    },
  })
}
