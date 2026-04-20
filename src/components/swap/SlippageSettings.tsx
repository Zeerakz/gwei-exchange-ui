"use client"

import React, { useState } from "react"
import { Settings } from "lucide-react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface SlippageSettingsProps {
  slippageBPS: number // Current slippage in basis points (50 = 0.5%)
  onSlippageChange: (slippageBPS: number) => void
  maxPriceImpactBPS?: number // Max price impact in basis points (500 = 5%)
  onMaxPriceImpactChange?: (maxPriceImpactBPS: number) => void
}

export const SlippageSettings: React.FC<SlippageSettingsProps> = ({
  slippageBPS,
  onSlippageChange,
  maxPriceImpactBPS,
  onMaxPriceImpactChange,
}) => {
  const [customSlippage, setCustomSlippage] = useState("")
  const [isOpen, setIsOpen] = useState(false)

  // Preset slippage values in BPS
  const presets = [10, 50, 100] // 0.1%, 0.5%, 1%

  const handlePresetClick = (bps: number) => {
    onSlippageChange(bps)
    setCustomSlippage("")
  }

  const handleCustomSlippageChange = (value: string) => {
    setCustomSlippage(value)

    // Parse percentage and convert to BPS
    const percentage = parseFloat(value)
    if (!isNaN(percentage) && percentage >= 0 && percentage <= 50) {
      const bps = Math.round(percentage * 100)
      onSlippageChange(bps)
    }
  }

  const handleMaxPriceImpactChange = (value: string) => {
    if (!onMaxPriceImpactChange) return

    const percentage = parseFloat(value)
    if (!isNaN(percentage) && percentage >= 0 && percentage <= 100) {
      const bps = Math.round(percentage * 100)
      onMaxPriceImpactChange(bps)
    }
  }

  // Convert BPS to percentage for display
  const slippagePercentage = slippageBPS / 100
  const maxPriceImpactPercentage = maxPriceImpactBPS ? maxPriceImpactBPS / 100 : 5

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 hover:bg-card3"
        >
          <Settings className="h-4 w-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 bg-card2 border-card3" align="end">
        <div className="space-y-4">
          {/* Slippage Tolerance */}
          <div>
            <Label className="text-sm font-medium">Slippage Tolerance</Label>
            <p className="text-xs text-muted-foreground mb-3">
              Your transaction will revert if the price changes unfavorably by more than this percentage.
            </p>

            {/* Preset buttons */}
            <div className="flex gap-2 mb-3">
              {presets.map((preset) => (
                <Button
                  key={preset}
                  variant={slippageBPS === preset && !customSlippage ? "default" : "outline"}
                  size="sm"
                  onClick={() => handlePresetClick(preset)}
                  className={`flex-1 text-xs ${
                    slippageBPS === preset && !customSlippage
                      ? "bg-yellow-500 text-white hover:bg-yellow-600"
                      : "hover:bg-card3"
                  }`}
                >
                  {preset / 100}%
                </Button>
              ))}
            </div>

            {/* Custom input */}
            <div className="flex items-center gap-2">
              <Input
                type="number"
                placeholder="Custom"
                value={customSlippage || (!presets.includes(slippageBPS) ? slippagePercentage.toString() : "")}
                onChange={(e) => handleCustomSlippageChange(e.target.value)}
                className="flex-1 text-sm"
                min="0"
                max="50"
                step="0.1"
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>

            {/* Warning for high slippage */}
            {slippageBPS > 500 && (
              <p className="text-xs text-orange-500 mt-2">
                High slippage tolerance. Your trade may be frontrun.
              </p>
            )}
          </div>

          {/* Max Price Impact (optional) */}
          {onMaxPriceImpactChange && (
            <div>
              <Label className="text-sm font-medium">Max Price Impact</Label>
              <p className="text-xs text-muted-foreground mb-3">
                Transaction will revert if price impact exceeds this threshold.
              </p>

              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={maxPriceImpactPercentage}
                  onChange={(e) => handleMaxPriceImpactChange(e.target.value)}
                  className="flex-1 text-sm"
                  min="0"
                  max="100"
                  step="0.5"
                />
                <span className="text-sm text-muted-foreground">%</span>
              </div>
            </div>
          )}

          {/* Info */}
          <div className="pt-3 border-t border-card3">
            <p className="text-xs text-muted-foreground">
              <strong>Current settings:</strong><br />
              Slippage: {slippagePercentage}% ({slippageBPS} BPS)<br />
              {maxPriceImpactBPS && `Max Impact: ${maxPriceImpactPercentage}% (${maxPriceImpactBPS} BPS)`}
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
