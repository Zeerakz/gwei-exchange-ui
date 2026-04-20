import { getCurrentPrice, TOKEN_BASE_PRICES, TOKEN_VOLATILITY, TOKEN_VOLUME_BASE } from "./dummyPriceData";
import { getTokenBySymbol } from "@/config/tokens";
import type { Trade, OrderBookEntry, OrderBook } from "@/types"

export interface MarketData {
  trades: Trade[];
  orderBook: OrderBook;
  currentPrice: number;
  priceChange24h: number;
  volume24h: number;
  high24h: number;
  low24h: number;
}

// Store for tracking price movement across calls
const priceTracker = new Map<string, { price: number; lastUpdate: number }>();

export function getRealisticCurrentPrice(symbol: string): number {
  const basePrice = TOKEN_BASE_PRICES[symbol] || 1.0;
  const now = Date.now();
  const existing = priceTracker.get(symbol);
  
  if (!existing || now - existing.lastUpdate > 60000) { // Update every minute
    const volatility = TOKEN_VOLATILITY[symbol] || 0.05;
    const priceChange = (Math.random() - 0.5) * volatility * 0.1; // Small hourly change
    const newPrice = existing ? 
      existing.price * (1 + priceChange) : 
      basePrice * (0.95 + Math.random() * 0.1); // ±5% from base price
    
    priceTracker.set(symbol, { price: newPrice, lastUpdate: now });
    return newPrice;
  }
  
  return existing.price;
}

export function generateRealisticOrderBook(symbol: string, levels: number = 20): OrderBook {
  const token = getTokenBySymbol(symbol);
  if (!token) {
    return { buy: [], sell: [] };
  }

  const currentPrice = getRealisticCurrentPrice(symbol);
  const volatility = TOKEN_VOLATILITY[symbol] || 0.05;
  const baseVolume = TOKEN_VOLUME_BASE[symbol] || 100000;
  
  // Generate spread based on token type
  let spreadPercent = 0.001; // 0.1% default
  if (symbol === "USDC" || symbol === "USDT" || symbol === "monUSD") {
    spreadPercent = 0.0005; // Tighter spread for stablecoins
  } else if (["YAKI", "CHOG", "DAK"].includes(symbol)) {
    spreadPercent = 0.005; // Wider spread for meme tokens
  }
  
  const spread = currentPrice * spreadPercent;
  
  const buy: OrderBookEntry[] = [];
  const sell: OrderBookEntry[] = [];
  
  // Generate buy orders (below current price)
  for (let i = 0; i < levels; i++) {
    const priceOffset = (spread / 2) + (i * spread * 0.1);
    const price = currentPrice - priceOffset;
    
    // Volume decreases exponentially away from current price
    const distanceFactor = Math.exp(-i * 0.15);
    const randomFactor = 0.3 + Math.random() * 0.7;
    const volume = (baseVolume / 10000) * distanceFactor * randomFactor;
    
    buy.push({
      price: Math.max(0.000001, Number(price.toFixed(6))),
      volume: Math.round(volume * 100) / 100
    });
  }
  
  // Generate sell orders (above current price)
  for (let i = 0; i < levels; i++) {
    const priceOffset = (spread / 2) + (i * spread * 0.1);
    const price = currentPrice + priceOffset;
    
    // Volume decreases exponentially away from current price
    const distanceFactor = Math.exp(-i * 0.15);
    const randomFactor = 0.3 + Math.random() * 0.7;
    const volume = (baseVolume / 10000) * distanceFactor * randomFactor;
    
    sell.push({
      price: Number(price.toFixed(6)),
      volume: Math.round(volume * 100) / 100
    });
  }
  
  return { buy, sell };
}

export function generateRealisticTrades(symbol: string, count: number = 50): Trade[] {
  const token = getTokenBySymbol(symbol);
  if (!token) {
    return [];
  }

  const currentPrice = getRealisticCurrentPrice(symbol);
  const volatility = TOKEN_VOLATILITY[symbol] || 0.05;
  const baseVolume = TOKEN_VOLUME_BASE[symbol] || 100000;
  
  const trades: Trade[] = [];
  const now = Date.now();
  let price = currentPrice * (0.98 + Math.random() * 0.04); // Start within ±2%
  
  for (let i = 0; i < count; i++) {
    // Generate realistic price movement
    const priceChange = (Math.random() - 0.5) * volatility * 0.02; // Small changes per trade
    price = price * (1 + priceChange);
    
    // Ensure price doesn't deviate too much from current price
    if (Math.abs(price - currentPrice) / currentPrice > 0.05) {
      price = currentPrice + (Math.random() - 0.5) * currentPrice * 0.02;
    }
    
    // Generate volume with power law distribution
    const volumeMultiplier = Math.pow(Math.random(), 2); // Favor smaller volumes
    const volume = (baseVolume / 50000) * (0.1 + volumeMultiplier * 0.9);
    
    // Determine direction based on price movement
    let direction: 'buy' | 'sell' = 'buy';
    if (i > 0) {
      const lastTrade = trades[trades.length - 1];
      if (price > lastTrade.price) {
        direction = Math.random() > 0.3 ? 'buy' : 'sell'; // Mostly buy when price goes up
      } else if (price < lastTrade.price) {
        direction = Math.random() > 0.3 ? 'sell' : 'buy'; // Mostly sell when price goes down
      } else {
        direction = Math.random() > 0.5 ? 'buy' : 'sell';
      }
    }
    
    // Generate realistic trader addresses (optional)
    const traderAddresses = [
      '0x1a2b...3c4d', '0x5e6f...7a8b', '0x9c0d...1e2f', 
      '0x3f4e...5d6c', '0x7b8a...9f0e', '0xd1c2...3b4a'
    ];
    
    trades.push({
      price: Number(price.toFixed(6)),
      volume: Math.round(volume * 1000) / 1000,
      timestamp: now - (count - i) * (2000 + Math.random() * 8000), // Irregular intervals
      direction,
      trader: Math.random() > 0.7 ? traderAddresses[Math.floor(Math.random() * traderAddresses.length)] : undefined
    });
  }
  
  // Sort by timestamp (newest first)
  return trades.sort((a, b) => b.timestamp - a.timestamp);
}

export function generate24hStats(symbol: string, trades: Trade[]): {
  priceChange24h: number;
  volume24h: number;
  high24h: number;
  low24h: number;
} {
  const currentPrice = getRealisticCurrentPrice(symbol);
  const volatility = TOKEN_VOLATILITY[symbol] || 0.05;
  
  // Calculate realistic 24h stats
  const priceChange24h = (Math.random() - 0.5) * volatility * 2; // Daily change within volatility range
  
  const volume24h = trades.reduce((sum, trade) => sum + (trade.price * trade.volume), 0) * (10 + Math.random() * 40);
  
  const high24h = currentPrice * (1 + Math.abs(priceChange24h) / 2 + Math.random() * volatility / 4);
  const low24h = currentPrice * (1 - Math.abs(priceChange24h) / 2 - Math.random() * volatility / 4);
  
  return {
    priceChange24h: Number((priceChange24h * 100).toFixed(2)), // Percentage
    volume24h: Math.round(volume24h),
    high24h: Number(high24h.toFixed(6)),
    low24h: Number(low24h.toFixed(6))
  };
}

export function generateCompleteMarketData(symbol: string): MarketData {
  const trades = generateRealisticTrades(symbol);
  const orderBook = generateRealisticOrderBook(symbol);
  const currentPrice = getRealisticCurrentPrice(symbol);
  const stats = generate24hStats(symbol, trades);
  
  return {
    trades,
    orderBook,
    currentPrice,
    ...stats
  };
}

// Helper function to get ticker display format
export function getTickerDisplay(symbol: string): { base: string; quote: string } {
  const token = getTokenBySymbol(symbol);
  if (!token) {
    return { base: symbol, quote: 'USD' };
  }
  
  // Most tokens are traded against USD for display purposes
  // but could be against USDC/USDT in practice
  return {
    base: token.symbol,
    quote: 'USD'
  };
}