import { Address } from "viem"

export interface FaucetToken {
  symbol: string
  name: string
  address: Address
  decimals: number
  mintAmount: string // Human-readable amount per claim
  priceUSD: number
  category: "stablecoin" | "crypto"
  logoUrl: string
}

export const FAUCET_TOKENS: FaucetToken[] = [
  {
    symbol: "tWMON2",
    name: "Test Wrapped MON v2",
    address: "0xd4dC72cFdcAcdBc76921Df85DcC356eE499D67f6",
    decimals: 18,
    mintAmount: "1000",
    priceUSD: 0.5,
    category: "crypto",
    logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/30495.png",
  },
  {
    symbol: "tUSDC2",
    name: "Test USDC v2",
    address: "0x0e2876798e08664893e6d7DEB04fd343860c248e",
    decimals: 6,
    mintAmount: "1000",
    priceUSD: 1.0,
    category: "stablecoin",
    logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/3408.png",
  },
  {
    symbol: "tUSDT",
    name: "Test USDT",
    address: "0x61Cb69c8C6D55bBB3590Ff780aE4DE4A6969a9ac",
    decimals: 6,
    mintAmount: "1000",
    priceUSD: 1.0,
    category: "stablecoin",
    logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/825.png",
  },
  {
    symbol: "tDAI",
    name: "Test DAI",
    address: "0x51Acba29fB705B98693fa2c3E4DcFA6c550B1148",
    decimals: 18,
    mintAmount: "1000",
    priceUSD: 1.0,
    category: "stablecoin",
    logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/4943.png",
  },
  {
    symbol: "tWBTC",
    name: "Test WBTC",
    address: "0x63F178Da8101406b8ec50fA85F82b254fd71B529",
    decimals: 8,
    mintAmount: "0.1",
    priceUSD: 100000,
    category: "crypto",
    logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/3717.png",
  },
  {
    symbol: "tWETH",
    name: "Test WETH",
    address: "0xa4bb20758E1F56CbD3B6aaaA8A689A00BaDfA9F2",
    decimals: 18,
    mintAmount: "1",
    priceUSD: 3500,
    category: "crypto",
    logoUrl: "https://s2.coinmarketcap.com/static/img/coins/64x64/1027.png",
  },
]

// MockERC20 mint ABI - anyone can call mint() on test tokens
export const MINTABLE_ERC20_ABI = [
  {
    inputs: [
      { internalType: "address", name: "to", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "mint",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const
