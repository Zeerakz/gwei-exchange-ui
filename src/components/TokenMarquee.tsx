"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { useRouter } from "next/navigation"
import { getCoinIcon } from "@/utils/portfolioData"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useTokensMarket } from "@/hooks/api/useMarketData"
import { normalizeTokensMarketData } from "@/lib/api/normalizers"
import { safeCurrency, safePercentage, safePrice } from "@/lib/api/normalizers"

/**
 * TokenMarquee - Scrolling ticker with real-time market data
 *
 * Data Source: React Query cache (shared with /market page)
 * - NO additional network requests
 * - Automatically updates when cache updates (from MarketContent polling)
 * - Uses same query key = same cache
 */
export default function TokenMarquee() {
  const router = useRouter()
  const [isPaused, setIsPaused] = useState(false)
  const [hoveredToken, setHoveredToken] = useState<string | null>(null)
  const [currentTransform, setCurrentTransform] = useState(0)
  const marqueeRef = useRef<HTMLDivElement>(null)
  const animationRef = useRef<number>(undefined)
  const startTimeRef = useRef<number>(undefined)
  const pauseTimeRef = useRef<number>(0)

  // ✅ Use React Query cache (same query key as MarketContent)
  // This will NOT create additional network requests!
  const { data, isLoading } = useTokensMarket(
    { limit: 100 },
    {
      staleTime: 5 * 1000,
      // NO refetchInterval! Gets updates from MarketContent's polling
    }
  )

  // Normalize and get top 20 tokens by volume
  const tokens = useMemo(() => {
    if (!data?.data?.tokens) return []

    const normalized = normalizeTokensMarketData(data.data.tokens, false)
    return normalized
      .sort((a, b) => b.volume24h - a.volume24h)
      .slice(0, 20)
  }, [data])

  // Smooth animation with proper pause/resume
  useEffect(() => {
    if (isLoading || tokens.length === 0) return

    const animate = (timestamp: number) => {
      if (!startTimeRef.current) {
        startTimeRef.current = timestamp - pauseTimeRef.current
      }

      if (!isPaused) {
        const elapsed = timestamp - startTimeRef.current
        const duration = 45000 // 45 seconds for full cycle
        const progress = (elapsed % duration) / duration
        const translateX = -progress * 50 // Move from 0% to -50%

        setCurrentTransform(translateX)

        if (marqueeRef.current) {
          marqueeRef.current.style.transform = `translateX(${translateX}%)`
        }

        animationRef.current = requestAnimationFrame(animate)
      } else {
        // Store the pause time to resume from the same position
        pauseTimeRef.current = timestamp - startTimeRef.current
        startTimeRef.current = undefined
      }
    }

    if (!isPaused) {
      animationRef.current = requestAnimationFrame(animate)
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [isPaused, isLoading, tokens.length])

  const handleMouseEnter = () => setIsPaused(true)
  const handleMouseLeave = () => setIsPaused(false)

  const handleTokenClick = (token: { symbol: string; address: string }) => {
    // Use query params instead of dynamic route for better performance
    router.push(`/spot?address=${token.address}`)
  }

  if (isLoading || tokens.length === 0) {
    return (
      <div className="flex items-center justify-center py-2">
        <div className="animate-pulse text-sm text-muted-foreground">
          Loading market data...
        </div>
      </div>
    )
  }

  // Duplicate tokens for seamless loop
  const duplicatedTokens = [...tokens, ...tokens]

  return (
    <div className="relative w-full overflow-hidden">
      <div
        ref={marqueeRef}
        className="flex items-center gap-6"
        style={{
          transform: `translateX(${currentTransform}%)`,
          transition: isPaused ? 'none' : 'transform 0.1s linear',
        }}
      >
        {duplicatedTokens.map((token, index) => {
          const tokenKey = `${token.symbol}-${index}`
          const isHovered = hoveredToken === tokenKey

          return (
            <Popover key={tokenKey} open={isHovered}>
              <PopoverTrigger asChild>
                <div
                  className="flex items-center gap-2 whitespace-nowrap cursor-pointer hover:bg-accent/50 rounded px-2 py-1 transition-colors"
                  onClick={() => handleTokenClick({ symbol: token.symbol, address: token.address })}
                  onMouseEnter={() => {
                    handleMouseEnter()
                    setHoveredToken(tokenKey)
                  }}
                  onMouseLeave={() => {
                    handleMouseLeave()
                    setHoveredToken(null)
                  }}
                >
                <img
                  src={token.logo || getCoinIcon(token.symbol)}
                  alt={token.name}
                  className="h-4 w-4 rounded-full"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement
                    target.src = getCoinIcon(token.symbol)
                  }}
                />
                <div className="flex items-center gap-1">
                  <span className="font-medium text-xs">{token.symbol}</span>
                  <span className="text-xs text-muted-foreground">
                    {safePrice(token.price)}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      token.priceChange24h >= 0
                        ? 'text-green-500'
                        : 'text-red-500'
                    }`}
                  >
                    {safePercentage(token.priceChange24h, 2)}
                  </span>
                </div>
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-80" side="top">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={token.logo || getCoinIcon(token.symbol)}
                    alt={token.name}
                    className="h-10 w-10 rounded-full"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement
                      target.src = getCoinIcon(token.symbol)
                    }}
                  />
                  <div>
                    <h4 className="font-semibold">{token.name}</h4>
                    <p className="text-sm text-muted-foreground">{token.symbol}</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Price</p>
                    <p className="font-medium font-mono">{safePrice(token.price)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">24h Change</p>
                    <p
                      className={`font-medium ${
                        token.priceChange24h >= 0
                          ? 'text-green-500'
                          : 'text-red-500'
                      }`}
                    >
                      {safePercentage(token.priceChange24h, 2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Volume 24h</p>
                    <p className="font-medium font-mono">{safeCurrency(token.volume24h)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Market Cap</p>
                    <p className="font-medium font-mono">{safeCurrency(token.marketCap)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Liquidity</p>
                    <p className="font-medium font-mono">{safeCurrency(token.liquidity)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Security</p>
                    <p className="font-medium">
                      {token.security ? `${token.security}/100` : 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Swaps: {token.swaps.toLocaleString()} | Makers: {token.makers.toLocaleString()}
                  </p>
                  <button
                    onClick={() => handleTokenClick({ symbol: token.symbol, address: token.address })}
                    className="w-full px-3 py-1.5 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                  >
                    Trade {token.symbol}
                  </button>
                </div>
              </div>
            </PopoverContent>
            </Popover>
          )
        })}
      </div>
    </div>
  )
}