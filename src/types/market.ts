// Tipe data untuk satu baris di tabel
export interface MarketData {
  name: string;
  logo: string;
  symbol: string;
  image?: string;
  price: string;
  priceChange: string;
  volume: string;
  volumeChange: string;
  marketCap: string;
  liquidity: string;
  swaps: string;
  makers: string;
  security: string;
  age: string;
  id: string;
  address: string;
  decimals: number;
  type: "new" | "trending" | "watchlist" | "launch-pads";
}
