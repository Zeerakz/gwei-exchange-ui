"use client"

import React, { useEffect, useState, useMemo } from "react"
import { observer } from "mobx-react-lite"
import { reaction } from "mobx"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts"
import { latestTradeStore } from "@/stores/LatestTradeStore"
import { cn } from "@/lib/utils"

interface DepthDataPoint {
  price: number
  buyVolume: number
  sellVolume: number
  cumulativeBuy: number
  cumulativeSell: number
}

interface CustomTooltipProps {
  active?: boolean
  payload?: any[]
  label?: string
}

const CustomTooltip = ({ active, payload }: CustomTooltipProps) => {
  if (!active || !payload || !payload.length) return null

  const data = payload[0].payload
  const isBuySide = data.cumulativeBuy > 0 && data.cumulativeSell === 0
  const isSellSide = data.cumulativeSell > 0 && data.cumulativeBuy === 0

  return (
    <div className="rounded-lg bg-card3 border border-border/50 px-3 py-2 shadow-lg">
      <div className="text-xs space-y-1">
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Price</span>
          <span className={cn(
            "font-mono font-medium",
            isBuySide ? "text-green-400" : isSellSide ? "text-red-400" : "text-white"
          )}>
            ${data.price.toFixed(6)}
          </span>
        </div>
        {isBuySide && (
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Cumulative Buy</span>
            <span className="font-mono text-green-400">
              {data.cumulativeBuy.toFixed(2)}
            </span>
          </div>
        )}
        {isSellSide && (
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Cumulative Sell</span>
            <span className="font-mono text-red-400">
              {data.cumulativeSell.toFixed(2)}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

interface DepthChartProps {
  symbol?: string
  className?: string
}

export const DepthChart = observer(({ symbol, className }: DepthChartProps) => {
  const [chartData, setChartData] = useState<DepthDataPoint[]>([])
  const [midPrice, setMidPrice] = useState<number>(0)

  useEffect(() => {
    const tokenSymbol = symbol?.toUpperCase() || 'MON'
    latestTradeStore.setSymbol(tokenSymbol)
  }, [symbol])

  useEffect(() => {
    const dispose = reaction(
      () => ({
        buyData: latestTradeStore.cumulativeBuyData,
        sellData: latestTradeStore.cumulativeSellData,
        currentPrice: latestTradeStore.currentPrice,
      }),
      ({ buyData, sellData, currentPrice }) => {
        // Calculate mid price
        if (buyData.length > 0 && sellData.length > 0) {
          const highestBuy = Math.max(...buyData.map(d => d.price))
          const lowestSell = Math.min(...sellData.map(d => d.price))
          setMidPrice((highestBuy + lowestSell) / 2)
        } else {
          setMidPrice(currentPrice)
        }

        // Build unified chart data with buy side (left) and sell side (right)
        const buyPoints: DepthDataPoint[] = buyData
          .sort((a, b) => a.price - b.price) // Sort ascending for chart
          .map(d => ({
            price: d.price,
            buyVolume: d.volume,
            sellVolume: 0,
            cumulativeBuy: d.volume,
            cumulativeSell: 0,
          }))

        const sellPoints: DepthDataPoint[] = sellData
          .sort((a, b) => a.price - b.price) // Sort ascending for chart
          .map(d => ({
            price: d.price,
            buyVolume: 0,
            sellVolume: d.volume,
            cumulativeBuy: 0,
            cumulativeSell: d.volume,
          }))

        // Combine and sort by price
        const combined = [...buyPoints, ...sellPoints].sort((a, b) => a.price - b.price)
        setChartData(combined)
      },
      { fireImmediately: true }
    )

    return dispose
  }, [])

  // Calculate domain for better visualization
  const { minPrice, maxPrice, maxVolume } = useMemo(() => {
    if (chartData.length === 0) {
      return { minPrice: 0, maxPrice: 1, maxVolume: 100 }
    }

    const prices = chartData.map(d => d.price)
    const volumes = chartData.map(d => Math.max(d.cumulativeBuy, d.cumulativeSell))

    return {
      minPrice: Math.min(...prices) * 0.98,
      maxPrice: Math.max(...prices) * 1.02,
      maxVolume: Math.max(...volumes) * 1.1,
    }
  }, [chartData])

  const formatPrice = (price: number) => {
    if (price >= 1) return `$${price.toFixed(2)}`
    if (price >= 0.01) return `$${price.toFixed(4)}`
    return `$${price.toFixed(6)}`
  }

  const formatVolume = (volume: number) => {
    if (volume >= 1000000) return `${(volume / 1000000).toFixed(1)}M`
    if (volume >= 1000) return `${(volume / 1000).toFixed(1)}K`
    return volume.toFixed(0)
  }

  if (latestTradeStore.initialLoading || chartData.length === 0) {
    return (
      <div className={cn("h-full w-full flex items-center justify-center", className)}>
        <div className="text-center">
          <div className="animate-pulse text-muted-foreground mb-2">Loading depth chart...</div>
        </div>
      </div>
    )
  }

  return (
    <div className={cn("h-full w-full flex flex-col", className)}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/30">
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium">Depth Chart</span>
          <div className="flex items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
              <span className="text-muted-foreground">Bids</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span className="text-muted-foreground">Asks</span>
            </div>
          </div>
        </div>
        {midPrice > 0 && (
          <div className="text-xs">
            <span className="text-muted-foreground">Mid: </span>
            <span className="font-mono text-white">{formatPrice(midPrice)}</span>
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="flex-1 p-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="buyGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#22c55e" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="sellGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#333"
              vertical={false}
            />

            <XAxis
              dataKey="price"
              type="number"
              domain={[minPrice, maxPrice]}
              tickFormatter={formatPrice}
              tick={{ fill: '#888', fontSize: 10 }}
              stroke="#444"
              tickLine={{ stroke: '#444' }}
            />

            <YAxis
              tickFormatter={formatVolume}
              tick={{ fill: '#888', fontSize: 10 }}
              stroke="#444"
              tickLine={{ stroke: '#444' }}
              domain={[0, maxVolume]}
              width={50}
            />

            <Tooltip content={<CustomTooltip />} />

            {/* Mid price reference line */}
            {midPrice > 0 && (
              <ReferenceLine
                x={midPrice}
                stroke="#666"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
            )}

            {/* Buy area (green) */}
            <Area
              type="stepAfter"
              dataKey="cumulativeBuy"
              stroke="#22c55e"
              strokeWidth={2}
              fill="url(#buyGradient)"
              isAnimationActive={false}
            />

            {/* Sell area (red) */}
            <Area
              type="stepAfter"
              dataKey="cumulativeSell"
              stroke="#ef4444"
              strokeWidth={2}
              fill="url(#sellGradient)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
})

export default DepthChart
