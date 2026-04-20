import { Address, formatUnits, erc20Abi } from "viem";
import { getPublicClient } from "@/lib/web3";
import { MONAD_TOKENS, TokenInfo, getTokensForNetwork } from "@/config/tokens";
import { getRealisticCurrentPrice } from "./realisticMarketData";
import { balanceCache } from "@/lib/balance-cache";
import { balanceRateLimiter } from "@/lib/rate-limiter";
import { NetworkKey, DEFAULT_NETWORK } from "@/config/network";

// Enhanced coin icon configuration system
export interface CoinIconConfig {
  url: string;
  alt?: string;
  fallback?: string;
  category?: 'native' | 'wrapped' | 'stablecoin' | 'defi' | 'meme' | 'lp';
}

// Comprehensive coin icon database
const COIN_ICONS: Record<string, CoinIconConfig> = {
  // Native & Wrapped Monad
  'MON': { 
    url: 'https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png',
    alt: 'Monad',
    category: 'native'
  },
  'WMON': { 
    url: 'https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png',
    alt: 'Wrapped Monad',
    category: 'wrapped'
  },
  
  // Stablecoins
  'USDC': { 
    url: 'https://s2.coinmarketcap.com/static/img/coins/64x64/3408.png',
    alt: 'USD Coin',
    category: 'stablecoin'
  },
  'USDT': { 
    url: 'https://s2.coinmarketcap.com/static/img/coins/64x64/825.png',
    alt: 'Tether',
    category: 'stablecoin'
  },
  'monUSD': { 
    url: 'https://s2.coinmarketcap.com/static/img/coins/64x64/3408.png',
    alt: 'Monad USD',
    category: 'stablecoin'
  },
  
  // Major cryptocurrencies
  'WETH': { 
    url: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1027.png',
    alt: 'Wrapped Ethereum',
    category: 'wrapped'
  },
  'WBTC': { 
    url: 'https://s2.coinmarketcap.com/static/img/coins/64x64/3717.png',
    alt: 'Wrapped Bitcoin',
    category: 'wrapped'
  },
  
  // Monad Ecosystem Tokens
  'YAKI': { 
    url: 'https://imagedelivery.net/tWwhAahBw7afBzFUrX5mYQ/6679b698-a845-412b-504b-23463a3e1900/public',
    alt: 'YAKI Token',
    category: 'meme'
  },
  'CHOG': { 
    url: 'https://imagedelivery.net/tWwhAahBw7afBzFUrX5mYQ/27759359-9374-4995-341c-b2636a432800/public',
    alt: 'CHOG Token',
    category: 'meme'
  },
  'DAK': { 
    url: 'https://imagedelivery.net/tWwhAahBw7afBzFUrX5mYQ/5d1206c2-042c-4edc-9f8b-dcef2e9e8f00/public',
    alt: 'DAK Token',
    category: 'defi'
  },
  
  // DeFi Tokens
  'fMON': { 
    url: 'https://storage.googleapis.com/influencer-272204.appspot.com/public/internal-tools/1732175511490/54777.png',
    alt: 'Fluid MON',
    category: 'defi'
  },
  'aprMON': { 
    url: 'https://pbs.twimg.com/profile_images/1821177411796410369/GtzmUXok_400x400.jpg',
    alt: 'April MON',
    category: 'defi'
  },
  'gMON': { 
    url: 'https://www.magmastaking.xyz/gMON.png',
    alt: 'Governance MON',
    category: 'defi'
  },
  'shMON': { 
    url: 'https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png',
    alt: 'Shared MON',
    category: 'defi'
  }
};

// Default fallback icon (Monad logo - used when no identicon possible)
const DEFAULT_ICON = 'https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png';

/**
 * Generate a unique color from address hash
 * Returns HSL color string for visual distinction
 */
export function getAddressColor(address: string): string {
  if (!address || address.length < 10) return 'hsl(220, 50%, 50%)'; // Default blue

  // Simple hash from last 6 chars of address
  const hex = address.slice(-6).toLowerCase();
  let hash = 0;
  for (let i = 0; i < hex.length; i++) {
    const char = hex.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }

  // Generate vibrant HSL color (avoid too dark/light)
  const hue = Math.abs(hash) % 360;
  const saturation = 55 + (Math.abs(hash >> 8) % 25); // 55-80%
  const lightness = 45 + (Math.abs(hash >> 16) % 15);  // 45-60%

  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

/**
 * Check if a symbol has a known icon in our database
 */
export function hasKnownIcon(symbol: string): boolean {
  const baseSymbol = symbol.split('/')[0].toUpperCase();
  return baseSymbol in COIN_ICONS;
}

// Enhanced function to get coin icon URL with customization options
export function getCoinIcon(
  symbol: string,
  options: {
    fallback?: string;
    size?: '32x32' | '64x64' | '128x128' | '200x200';
    category?: string;
    address?: string;  // NEW: optional address for identicon fallback
  } = {}
): string {
  // Extract base symbol from pairs (e.g., "MON/USDC" -> "MON")
  const baseSymbol = symbol.split('/')[0].toUpperCase();

  // Get icon config from our known icons database
  const iconConfig = COIN_ICONS[baseSymbol];

  if (iconConfig) {
    return iconConfig.url;
  }

  // If address provided but no known icon, return empty string
  // (caller should use getAddressColor to render identicon)
  if (options.address) {
    return ''; // Signal to use identicon
  }

  // Use custom fallback or default
  return options.fallback || DEFAULT_ICON;
}

// Function to get coin metadata
export function getCoinMetadata(symbol: string): CoinIconConfig | null {
  const baseSymbol = symbol.split('/')[0].toUpperCase();
  return COIN_ICONS[baseSymbol] || null;
}

// Function to get coins by category
export function getCoinsByCategory(category: CoinIconConfig['category']): string[] {
  return Object.entries(COIN_ICONS)
    .filter(([_, config]) => config.category === category)
    .map(([symbol]) => symbol);
}

export interface RealBalanceData {
  asset: string;
  symbol: string;
  address: Address;
  balance: bigint;
  decimals: number;
  totalBalance: string;
  availableBalance: string;
  usdValue: number;
  lendBorrow: string;
  openOrders: string;
  apy?: string;
  image?: string;
}

export interface OrderHistoryEntry {
  hash: string;
  timestamp: number;
  type: 'buy' | 'sell' | 'transfer_in' | 'transfer_out';
  asset: string;
  amount: string;
  price?: string;
  total?: string;
  status: 'completed' | 'pending' | 'failed';
  from?: Address;
  to?: Address;
}

export interface DummyPosition {
  asset: string;
  positionSize: string;
  entryPrice: string;
  currentPrice: string;
  pnl: string;
  pnlPercentage: string;
  leverage: string;
  side: 'long' | 'short';
  unrealizedPnl: number;
  image?: string;
}

export interface DummyOpenOrder {
  id: string;
  pair: string;
  type: 'limit' | 'market' | 'stop';
  side: 'buy' | 'sell';
  amount: string;
  price: string;
  filled: string;
  remaining: string;
  status: 'open' | 'partial';
  timestamp: number;
}

export interface DummyFillHistory {
  id: string;
  pair: string;
  side: 'buy' | 'sell';
  amount: string;
  price: string;
  total: string;
  fee: string;
  timestamp: number;
  orderId: string;
}

export interface DummyBorrow {
  asset: string;
  borrowedAmount: string;
  collateralAmount: string;
  interestRate: string;
  liquidationPrice: string;
  healthFactor: string;
  timestamp: number;
}

// Priority tokens to always fetch (high-liquidity, stablecoins, native)
const PRIORITY_TOKENS = [
  'WMON', 'USDC', 'USDT', 'YAKI', 'CHOG', 'DAK',
  'monUSD', 'fMON', 'aprMON', 'gMON', 'shMON'
];

/**
 * Industrial-grade balance fetching with:
 * - Multicall batching (117 calls → 1 call)
 * - Smart caching with TTL
 * - Rate limiting
 * - Priority token filtering
 * - Proper error handling
 * - Multi-network support
 *
 * @param userAddress - User wallet address
 * @param network - Network key (defaults to DEFAULT_NETWORK for backward compatibility)
 */
export async function fetchRealBalances(
  userAddress: Address,
  network: NetworkKey = DEFAULT_NETWORK
): Promise<RealBalanceData[]> {
  if (!userAddress) return [];

  // Rate limiting check - skip in development for easier testing
  const isDevelopment = process.env.NODE_ENV === 'development'
  if (!isDevelopment) {
    // Include network in rate limit key to allow fetching across networks
    const rateLimitKey = `${userAddress.toLowerCase()}-${network}`
    if (!balanceRateLimiter.isAllowed(rateLimitKey)) {
      console.warn(`[Balance] Rate limit exceeded for ${userAddress} on ${network}`);
      throw new Error('Rate limit exceeded. Please wait before fetching balances again.');
    }
  }

  // Get network-specific public client
  const publicClient = getPublicClient(network);
  const balances: RealBalanceData[] = [];

  console.log(`[Balance] Fetching balances for ${userAddress} on ${network}`);

  try {
    // Step 1: Fetch native token balance (MON)
    const nativeBalance = await publicClient.getBalance({ address: userAddress });
    const monPrice = getRealisticCurrentPrice('MON');
    const nativeUsdValue = parseFloat(formatUnits(nativeBalance, 18)) * monPrice;

    balances.push({
      asset: 'Monad',
      symbol: 'MON',
      address: '0x0000000000000000000000000000000000000000' as Address,
      balance: nativeBalance,
      decimals: 18,
      totalBalance: `${parseFloat(formatUnits(nativeBalance, 18)).toFixed(6)} MON`,
      availableBalance: `${parseFloat(formatUnits(nativeBalance, 18)).toFixed(6)} MON`,
      usdValue: nativeUsdValue,
      lendBorrow: '0.00 MON',
      openOrders: '0 Orders',
      apy: '0.00%',
      image: getCoinIcon('MON')
    });

    // Step 2: Get network-specific tokens and filter - prioritize important tokens
    const networkTokens = getTokensForNetwork(network);
    const tokenEntries = Object.entries(networkTokens)
      .filter(([_, token]) => !token.isNative)
      .sort(([symbolA], [symbolB]) => {
        // Priority tokens first
        const aPriority = PRIORITY_TOKENS.includes(symbolA) ? 0 : 1;
        const bPriority = PRIORITY_TOKENS.includes(symbolB) ? 0 : 1;
        return aPriority - bPriority;
      });

    // Step 3: Check cache first for all tokens
    const uncachedTokens: [string, TokenInfo][] = [];
    const cachedBalances: RealBalanceData[] = [];

    for (const [symbol, token] of tokenEntries) {
      const cachedBalance = balanceCache.get(userAddress, token.address);

      if (cachedBalance !== null) {
        // Use cached value
        const tokenPrice = getRealisticCurrentPrice(symbol);
        const formattedBalance = parseFloat(formatUnits(cachedBalance, token.decimals));
        const usdValue = formattedBalance * tokenPrice;

        if (cachedBalance > 0n || PRIORITY_TOKENS.includes(symbol)) {
          cachedBalances.push({
            asset: token.name,
            symbol: token.symbol,
            address: token.address,
            balance: cachedBalance,
            decimals: token.decimals,
            totalBalance: `${formattedBalance.toFixed(6)} ${token.symbol}`,
            availableBalance: `${formattedBalance.toFixed(6)} ${token.symbol}`,
            usdValue,
            lendBorrow: '0.00 ' + token.symbol,
            openOrders: '0 Orders',
            apy: getRealisticAPY(symbol),
            image: getCoinIcon(symbol)
          });
        }
      } else {
        uncachedTokens.push([symbol, token]);
      }
    }

    console.log(`[Balance] Cache hit: ${cachedBalances.length}, miss: ${uncachedTokens.length}`);
    balances.push(...cachedBalances);

    // Step 4: Batch fetch uncached tokens using multicall
    if (uncachedTokens.length > 0) {
      const contracts = uncachedTokens.map(([_, token]) => ({
        address: token.address,
        abi: erc20Abi,
        functionName: 'balanceOf' as const,
        args: [userAddress],
      }));

      console.log(`[Balance] Multicall batching ${contracts.length} token balance queries`);

      // Execute multicall - single RPC call instead of N calls
      const results = await publicClient.multicall({
        contracts,
        allowFailure: true // Continue even if some calls fail
      });

      // Process results and cache
      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        const [symbol, token] = uncachedTokens[i];

        try {
          if (result.status === 'success' && result.result !== undefined) {
            const balance = result.result as bigint;

            // Cache the balance
            balanceCache.set(userAddress, token.address, balance);

            const tokenPrice = getRealisticCurrentPrice(symbol);
            const formattedBalance = parseFloat(formatUnits(balance, token.decimals));
            const usdValue = formattedBalance * tokenPrice;

            // Only include tokens with non-zero balance or priority tokens
            if (balance > 0n || PRIORITY_TOKENS.includes(symbol)) {
              balances.push({
                asset: token.name,
                symbol: token.symbol,
                address: token.address,
                balance,
                decimals: token.decimals,
                totalBalance: `${formattedBalance.toFixed(6)} ${token.symbol}`,
                availableBalance: `${formattedBalance.toFixed(6)} ${token.symbol}`,
                usdValue,
                lendBorrow: '0.00 ' + token.symbol,
                openOrders: '0 Orders',
                apy: getRealisticAPY(symbol),
                image: getCoinIcon(symbol)
              });
            }
          } else {
            // Cache zero balance on failure to avoid repeated failures
            balanceCache.set(userAddress, token.address, 0n, 10000); // 10s TTL for failures
            console.warn(`[Balance] Failed to fetch ${symbol}:`, result.status === 'failure' ? result.error : 'unknown error');
          }
        } catch (error) {
          console.error(`[Balance] Error processing ${symbol}:`, error);
        }
      }
    }

    // Sort by USD value descending
    const sortedBalances = balances.sort((a, b) => b.usdValue - a.usdValue);

    console.log(`[Balance] Successfully fetched ${sortedBalances.length} token balances`);
    return sortedBalances;

  } catch (error) {
    console.error('[Balance] Critical error fetching balances:', error);
    return balances;
  }
}

// Real transaction history fetching (from blockchain)
export async function fetchOrderHistory(userAddress: Address): Promise<OrderHistoryEntry[]> {
  if (!userAddress) return [];
  
  try {
    // This would typically use your existing getTransactions function
    // Import it from your web3 library
    const { getTransactions } = await import('@/lib/web3');
    const transactions = await getTransactions(userAddress);
    
    return transactions.map((tx): OrderHistoryEntry => {
      const isIncoming = tx.to?.toLowerCase() === userAddress.toLowerCase();
      const amount = formatUnits(tx.value || 0n, 18);
      
      return {
        hash: tx.hash,
        timestamp: new Date(tx.timestamp).getTime(),
        type: isIncoming ? 'transfer_in' : 'transfer_out',
        asset: 'MON',
        amount: `${parseFloat(amount).toFixed(6)} MON`,
        price: `$${getRealisticCurrentPrice('MON').toFixed(4)}`,
        total: `$${(parseFloat(amount) * getRealisticCurrentPrice('MON')).toFixed(2)}`,
        status: 'completed' as const,
        from: tx.from,
        to: tx.to || undefined,
      };
    }).slice(0, 50); // Limit to 50 recent transactions
    
  } catch (error) {
    console.error('Error fetching order history:', error);
    return [];
  }
}

// Generate realistic APY based on token type
function getRealisticAPY(symbol: string): string {
  const rates = {
    'MON': '4.25%',
    'WMON': '4.10%', 
    'USDC': '8.75%',
    'USDT': '8.50%',
    'YAKI': '12.30%',
    'CHOG': '15.80%',
    'DAK': '18.90%',
    'fMON': '3.95%',
    'monUSD': '6.25%',
    'aprMON': '5.40%',
    'gMON': '7.15%',
    'shMON': '9.80%'
  };
  return rates[symbol as keyof typeof rates] || '0.00%';
}

// Generate realistic dummy positions
export function generateDummyPositions(): DummyPosition[] {
  const positions = [
    {
      asset: 'MON/USDC',
      side: 'long' as const,
      leverage: '3x',
      entryPrice: getRealisticCurrentPrice('MON') * 0.97,
      size: 150.5
    },
    {
      asset: 'WMON/USDT', 
      side: 'short' as const,
      leverage: '2x',
      entryPrice: getRealisticCurrentPrice('WMON') * 1.03,
      size: 75.25
    },
    {
      asset: 'YAKI/USDC',
      side: 'long' as const, 
      leverage: '5x',
      entryPrice: getRealisticCurrentPrice('YAKI') * 0.92,
      size: 1250.75
    }
  ];

  return positions.map((pos): DummyPosition => {
    const currentPrice = getRealisticCurrentPrice(pos.asset.split('/')[0]);
    const pnlMultiplier = pos.side === 'long' ? 1 : -1;
    const pnlRatio = pnlMultiplier * (currentPrice - pos.entryPrice) / pos.entryPrice;
    const leverageNum = parseFloat(pos.leverage);
    const leveragedPnl = pnlRatio * leverageNum;
    const unrealizedPnl = pos.size * pos.entryPrice * leveragedPnl;
    
    return {
      asset: pos.asset,
      positionSize: `${pos.size} ${pos.asset.split('/')[0]}`,
      entryPrice: `$${pos.entryPrice.toFixed(4)}`,
      currentPrice: `$${currentPrice.toFixed(4)}`,
      pnl: `${unrealizedPnl >= 0 ? '+' : ''}$${Math.abs(unrealizedPnl).toFixed(2)}`,
      pnlPercentage: `${leveragedPnl >= 0 ? '+' : ''}${(leveragedPnl * 100).toFixed(2)}%`,
      leverage: pos.leverage,
      side: pos.side,
      unrealizedPnl,
      image: getCoinIcon(pos.asset)
    };
  });
}

// Generate realistic open orders
export function generateDummyOpenOrders(): DummyOpenOrder[] {
  const orders = [
    {
      pair: 'MON/USDC',
      type: 'limit' as const,
      side: 'buy' as const,
      amount: '125.50',
      targetPrice: getRealisticCurrentPrice('MON') * 0.95,
      fillPercent: 0
    },
    {
      pair: 'USDC/USDT', 
      type: 'limit' as const,
      side: 'sell' as const,
      amount: '500.00',
      targetPrice: 1.001,
      fillPercent: 35
    },
    {
      pair: 'YAKI/USDC',
      type: 'stop' as const,
      side: 'sell' as const, 
      amount: '2500.75',
      targetPrice: getRealisticCurrentPrice('YAKI') * 0.85,
      fillPercent: 0
    }
  ];

  return orders.map((order, idx): DummyOpenOrder => {
    const filled = order.amount && order.fillPercent > 0 
      ? (parseFloat(order.amount) * order.fillPercent / 100).toFixed(2)
      : '0.00';
    const remaining = order.amount 
      ? (parseFloat(order.amount) - parseFloat(filled)).toFixed(2)
      : '0.00';
    
    return {
      id: `order-${Date.now()}-${idx}`,
      pair: order.pair,
      type: order.type,
      side: order.side,
      amount: order.amount,
      price: `$${order.targetPrice.toFixed(4)}`,
      filled: `${filled} ${order.pair.split('/')[0]}`,
      remaining: `${remaining} ${order.pair.split('/')[0]}`,
      status: order.fillPercent > 0 ? 'partial' as const : 'open' as const,
      timestamp: Date.now() - Math.random() * 86400000 * 7 // Last 7 days
    };
  });
}

// Generate realistic fill history  
export function generateDummyFillHistory(): DummyFillHistory[] {
  const fills: DummyFillHistory[] = [];
  const pairs = ['MON/USDC', 'WMON/USDT', 'YAKI/USDC', 'CHOG/USDT'];
  
  for (let i = 0; i < 15; i++) {
    const pair = pairs[Math.floor(Math.random() * pairs.length)];
    const token = pair.split('/')[0];
    const side: 'buy' | 'sell' = Math.random() > 0.5 ? 'buy' : 'sell';
    const amount = (Math.random() * 500 + 10).toFixed(2);
    const price = getRealisticCurrentPrice(token) * (0.95 + Math.random() * 0.1);
    const total = parseFloat(amount) * price;
    const fee = total * 0.001; // 0.1% fee
    
    fills.push({
      id: `fill-${Date.now()}-${i}`,
      pair,
      side,
      amount: `${amount} ${token}`,
      price: `$${price.toFixed(4)}`,
      total: `$${total.toFixed(2)}`,
      fee: `$${fee.toFixed(2)}`,
      timestamp: Date.now() - Math.random() * 86400000 * 30, // Last 30 days
      orderId: `order-${Date.now() - Math.random() * 1000}-${i}`
    });
  }
  
  return fills.sort((a, b) => b.timestamp - a.timestamp);
}

// Generate realistic borrow positions
export function generateDummyBorrows(): DummyBorrow[] {
  return [
    {
      asset: 'USDC',
      borrowedAmount: '1,250.00 USDC',
      collateralAmount: '0.75 MON',
      interestRate: '8.75%',
      liquidationPrice: `$${(getRealisticCurrentPrice('MON') * 0.7).toFixed(2)}`,
      healthFactor: '1.85',
      timestamp: Date.now() - 86400000 * 15 // 15 days ago
    },
    {
      asset: 'USDT',
      borrowedAmount: '500.00 USDT',
      collateralAmount: '1,250.00 YAKI',
      interestRate: '8.50%',
      liquidationPrice: `$${(getRealisticCurrentPrice('YAKI') * 0.6).toFixed(4)}`,
      healthFactor: '2.15',
      timestamp: Date.now() - 86400000 * 8 // 8 days ago
    }
  ];
}

// Generate realistic balance data (no RPC calls)
export function generateDummyBalances() {
  const balances = [
    {
      asset: 'Monad',
      symbol: 'MON',
      image: getCoinIcon('MON'),
      totalBalance: '2.5',
      availableBalance: '2.5',
      usdValue: 2.5 * getRealisticCurrentPrice('MON'),
      apy: '0.00%'
    },
    {
      asset: 'Wrapped MON',
      symbol: 'WMON',
      image: getCoinIcon('WMON'),
      totalBalance: '125.50',
      availableBalance: '100.25',
      usdValue: 125.50 * getRealisticCurrentPrice('WMON'),
      apy: '0.00%'
    },
    {
      asset: 'USD Coin',
      symbol: 'USDC',
      image: getCoinIcon('USDC'),
      totalBalance: '1,500.00',
      availableBalance: '1,250.00',
      usdValue: 1500.00,
      apy: '0.00%'
    },
    {
      asset: 'Tether USD',
      symbol: 'USDT',
      image: getCoinIcon('USDT'),
      totalBalance: '800.00',
      availableBalance: '750.00',
      usdValue: 800.00,
      apy: '0.00%'
    },
    {
      asset: 'YAKI',
      symbol: 'YAKI',
      image: getCoinIcon('YAKI'),
      totalBalance: '5,000.00',
      availableBalance: '4,500.00',
      usdValue: 5000.00 * getRealisticCurrentPrice('YAKI'),
      apy: '0.00%'
    },
    {
      asset: 'DAK',
      symbol: 'DAK',
      image: getCoinIcon('DAK'),
      totalBalance: '10,000.00',
      availableBalance: '8,500.00',
      usdValue: 10000.00 * getRealisticCurrentPrice('DAK'),
      apy: '0.00%'
    }
  ];

  return balances;
}