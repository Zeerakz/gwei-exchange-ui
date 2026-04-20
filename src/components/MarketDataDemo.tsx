"use client"

import { useState, useEffect } from "react"
import { MONAD_TOKENS } from "@/config/tokens"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowUp, ArrowDown, TrendingUp, Volume2, Activity } from "lucide-react"

interface MarketStats {
  currentPrice: number;
  priceChange24h: number;
  volume24h: number;
  high24h: number;
  low24h: number;
  trades: any[];
}

export function MarketDataDemo() {
  const [marketData, setMarketData] = useState<Record<string, MarketStats>>({})
  const [loading, setLoading] = useState(true)
  const [selectedToken, setSelectedToken] = useState("MON")

  const fetchMarketData = async (symbols: string[]) => {
    const promises = symbols.map(async (symbol) => {
      try {
        const response = await fetch(`/api/spot?symbol=${symbol}`)
        const data = await response.json()
        return {
          symbol,
          currentPrice: data.currentPrice,
          ...data.stats,
          trades: data.trades
        }
      } catch (error) {
        console.error(`Error fetching data for ${symbol}:`, error)
        return null
      }
    })

    const results = await Promise.all(promises)
    const newMarketData: Record<string, MarketStats> = {}
    
    results.forEach((result) => {
      if (result) {
        newMarketData[result.symbol] = result
      }
    })

    setMarketData(newMarketData)
    setLoading(false)
  }

  useEffect(() => {
    const tokenSymbols = Object.keys(MONAD_TOKENS)
    fetchMarketData(tokenSymbols)
    
    // Refresh every 10 seconds
    const interval = setInterval(() => {
      fetchMarketData(tokenSymbols)
    }, 10000)
    
    return () => clearInterval(interval)
  }, [])

  const selectedData = marketData[selectedToken]

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <Activity className="h-6 w-6 animate-spin mr-2" />
            Loading market data...
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Live Market Data - All Tokens</CardTitle>
          <p className="text-sm text-muted-foreground">
            Real-time market data for all Monad tokens with realistic pricing and volume
          </p>
        </CardHeader>
        <CardContent>
          {/* Token Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 mb-6">
            {Object.keys(MONAD_TOKENS).map((token) => {
              const data = marketData[token]
              if (!data) return null
              
              const isSelected = selectedToken === token
              const isPositive = data.priceChange24h >= 0
              
              return (
                <Button
                  key={token}
                  variant={isSelected ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedToken(token)}
                  className="flex flex-col h-auto p-3 text-left"
                >
                  <div className="text-xs font-semibold">{token}</div>
                  <div className="text-xs text-muted-foreground">
                    ${data.currentPrice.toFixed(4)}
                  </div>
                  <div className={`text-xs flex items-center ${
                    isPositive ? 'text-green-500' : 'text-red-500'
                  }`}>
                    {isPositive ? (
                      <ArrowUp className="h-3 w-3 mr-1" />
                    ) : (
                      <ArrowDown className="h-3 w-3 mr-1" />
                    )}
                    {Math.abs(data.priceChange24h).toFixed(2)}%
                  </div>
                </Button>
              )
            })}
          </div>

          {/* Selected Token Details */}
          {selectedData && (
            <div className="space-y-4">
              <div className="border-t pt-4">
                <div className="flex items-center gap-2 mb-4">
                  <h3 className="text-lg font-semibold">
                    {MONAD_TOKENS[selectedToken as keyof typeof MONAD_TOKENS]?.name} ({selectedToken})
                  </h3>
                  <Badge variant={selectedData.priceChange24h >= 0 ? "default" : "destructive"}>
                    {selectedData.priceChange24h >= 0 ? '+' : ''}{selectedData.priceChange24h.toFixed(2)}%
                  </Badge>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center text-sm text-muted-foreground">
                      <TrendingUp className="h-4 w-4 mr-1" />
                      Current Price
                    </div>
                    <div className="text-xl font-bold">
                      ${selectedData.currentPrice.toFixed(6)}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Volume2 className="h-4 w-4 mr-1" />
                      24h Volume
                    </div>
                    <div className="text-lg font-semibold">
                      ${selectedData.volume24h.toLocaleString()}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-sm text-muted-foreground">24h High</div>
                    <div className="text-lg font-semibold text-green-600">
                      ${selectedData.high24h.toFixed(6)}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-sm text-muted-foreground">24h Low</div>
                    <div className="text-lg font-semibold text-red-600">
                      ${selectedData.low24h.toFixed(6)}
                    </div>
                  </div>
                </div>

                {/* Recent Trades Preview */}
                <div className="mt-6 border-t pt-4">
                  <h4 className="text-sm font-semibold mb-3">Recent Trades</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedData.trades.slice(0, 10).map((trade: any, idx: number) => {
                      const prevTrade = selectedData.trades[idx + 1]
                      const isUp = prevTrade && trade.price > prevTrade.price
                      const age = Math.floor((Date.now() - trade.timestamp) / 1000)
                      
                      return (
                        <div key={idx} className="flex items-center justify-between text-sm py-1 px-2 rounded hover:bg-muted/50">
                          <div className={`flex items-center ${
                            isUp ? 'text-green-500' : trade.direction === 'sell' ? 'text-red-500' : 'text-muted-foreground'
                          }`}>
                            {isUp ? (
                              <ArrowUp className="h-3 w-3 mr-1" />
                            ) : trade.direction === 'sell' ? (
                              <ArrowDown className="h-3 w-3 mr-1" />
                            ) : null}
                            ${trade.price.toFixed(4)}
                          </div>
                          <div className="text-muted-foreground">
                            {trade.volume.toFixed(3)} {selectedToken}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {age}s ago
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}