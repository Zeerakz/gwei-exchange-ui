import { MONAD_TOKENS } from "@/config/tokens";

export interface PriceBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// Realistic base prices for each token (in USD)
export const TOKEN_BASE_PRICES: Record<string, number> = {
  MON: 2.45,
  WMON: 2.44,
  USDC: 1.00,
  USDT: 1.00,
  YAKI: 0.125,
  CHOG: 0.68,
  DAK: 0.34,
  fMON: 2.12,
  monUSD: 1.01,
  aprMON: 2.58,
  gMON: 2.67,
  shMON: 2.33,
};

// Volatility characteristics for each token type
export const TOKEN_VOLATILITY: Record<string, number> = {
  MON: 0.08,    // 8% daily volatility
  WMON: 0.08,   // Same as MON
  USDC: 0.002,  // Very low volatility (stablecoin)
  USDT: 0.002,  // Very low volatility (stablecoin)
  YAKI: 0.15,   // High volatility (meme token)
  CHOG: 0.12,   // High volatility (meme token)
  DAK: 0.14,    // High volatility (smaller cap)
  fMON: 0.09,   // Moderate volatility
  monUSD: 0.005, // Low volatility (stablecoin-like)
  aprMON: 0.06, // Lower volatility (LST)
  gMON: 0.10,   // Moderate volatility
  shMON: 0.11,  // Moderate to high volatility
};

// Volume patterns for different token types
export const TOKEN_VOLUME_BASE: Record<string, number> = {
  MON: 2500000,
  WMON: 2200000,
  USDC: 1800000,
  USDT: 1600000,
  YAKI: 850000,
  CHOG: 650000,
  DAK: 420000,
  fMON: 380000,
  monUSD: 320000,
  aprMON: 280000,
  gMON: 240000,
  shMON: 180000,
};

function generateRealisticPrice(
  previousClose: number,
  volatility: number,
  timeInterval: number = 1 // in minutes
): {open: number, high: number, low: number, close: number} {
  // Random walk with mean reversion
  const meanReversionFactor = 0.001;
  const basePrice = TOKEN_BASE_PRICES[Object.keys(TOKEN_BASE_PRICES)[0]];
  
  // Calculate price change
  const randomChange = (Math.random() - 0.5) * 2;
  const meanReversionAdjustment = (basePrice - previousClose) * meanReversionFactor;
  
  const priceChange = (randomChange * volatility * Math.sqrt(timeInterval / (24 * 60))) + meanReversionAdjustment;
  
  const open = previousClose;
  const close = Math.max(0.001, previousClose * (1 + priceChange));
  
  // Generate realistic high and low
  const maxMove = volatility * 0.5 * Math.sqrt(timeInterval / (24 * 60));
  const highMove = Math.random() * maxMove;
  const lowMove = Math.random() * maxMove;
  
  const high = Math.max(open, close) * (1 + highMove);
  const low = Math.min(open, close) * (1 - lowMove);
  
  return { open, high, low, close };
}

function generateRealisticVolume(baseVolume: number, priceMove: number): number {
  // Volume typically increases with price volatility
  const volumeMultiplier = 1 + Math.abs(priceMove) * 10;
  const randomFactor = 0.5 + Math.random(); // 0.5 to 1.5 multiplier
  
  return Math.floor(baseVolume * volumeMultiplier * randomFactor);
}

export function generateDummyData(
  symbol: string, 
  from: number, 
  to: number, 
  resolution: string = "1"
): PriceBar[] {
  const token = Object.entries(MONAD_TOKENS).find(([key]) => key === symbol)?.[1];
  if (!token) {
    return [];
  }
  
  const basePrice = TOKEN_BASE_PRICES[symbol] || 1.0;
  const volatility = TOKEN_VOLATILITY[symbol] || 0.05;
  const baseVolume = TOKEN_VOLUME_BASE[symbol] || 100000;
  
  // Convert resolution to minutes
  let intervalMinutes = 1;
  if (resolution.includes('D')) {
    intervalMinutes = parseInt(resolution) * 24 * 60;
  } else if (resolution.includes('W')) {
    intervalMinutes = parseInt(resolution) * 7 * 24 * 60;
  } else if (resolution.includes('M')) {
    intervalMinutes = parseInt(resolution) * 30 * 24 * 60;
  } else {
    intervalMinutes = parseInt(resolution) || 1;
  }
  
  const bars: PriceBar[] = [];
  const timeStep = intervalMinutes * 60; // Convert to seconds
  
  let currentPrice = basePrice;
  
  // Ensure we have a minimum number of data points
  if (to <= from) {
    to = from + (24 * 60 * 60); // Default to 24 hours if invalid range
  }

  // Don't generate future data - cap at current time
  const now = Math.floor(Date.now() / 1000);
  const maxTo = Math.min(to, now);

  for (let time = from; time <= maxTo; time += timeStep) {
    const priceData = generateRealisticPrice(currentPrice, volatility, intervalMinutes);
    const volume = generateRealisticVolume(baseVolume, (priceData.close - priceData.open) / priceData.open);

    bars.push({
      time,
      open: Number(priceData.open.toFixed(6)),
      high: Number(priceData.high.toFixed(6)),
      low: Number(priceData.low.toFixed(6)),
      close: Number(priceData.close.toFixed(6)),
      volume: volume
    });

    currentPrice = priceData.close;
  }

  // Ensure bars are sorted by time ascending
  return bars.sort((a, b) => a.time - b.time);
}

// Generate recent price data for a token (last 30 days)
export function generateRecentData(symbol: string, resolution: string = "1D"): PriceBar[] {
  const now = Math.floor(Date.now() / 1000);
  const thirtyDaysAgo = now - (30 * 24 * 60 * 60);
  
  return generateDummyData(symbol, thirtyDaysAgo, now, resolution);
}

// Get current price for a token
export function getCurrentPrice(symbol: string): number {
  const recentData = generateRecentData(symbol, "1");
  return recentData[recentData.length - 1]?.close || TOKEN_BASE_PRICES[symbol] || 1.0;
}

// Generate price with realistic daily patterns
export function generateRealisticDailyPattern(
  symbol: string,
  basePrice: number,
  hourOfDay: number
): number {
  const volatility = TOKEN_VOLATILITY[symbol] || 0.05;
  
  // Simulate trading volume patterns (higher volatility during active hours)
  let activityMultiplier = 1;
  if (hourOfDay >= 8 && hourOfDay <= 16) { // Active trading hours
    activityMultiplier = 1.5;
  } else if (hourOfDay >= 0 && hourOfDay <= 6) { // Low activity
    activityMultiplier = 0.7;
  }
  
  const adjustedVolatility = volatility * activityMultiplier;
  const priceChange = (Math.random() - 0.5) * adjustedVolatility * 0.1; // Hourly change
  
  return basePrice * (1 + priceChange);
}