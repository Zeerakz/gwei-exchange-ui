"use client"

import React, { useState } from "react"
import { observer } from "mobx-react-lite"
import { FiSettings } from "react-icons/fi"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import settingsStore, { TradingPreset } from "@/stores/settingsStore"

interface TradingSettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const TradingSettingsModal: React.FC<TradingSettingsModalProps> = observer(({
  open,
  onOpenChange,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<"1" | "2" | "3">("1")

  const getCurrentPreset = (): TradingPreset | undefined => {
    return settingsStore.presets.find(p => p.id === `preset-${selectedPreset}`)
  }

  const updateCurrentPreset = (updates: Partial<TradingPreset>) => {
    const presetId = `preset-${selectedPreset}`
    settingsStore.updatePreset(presetId, updates)
  }

  const setAsActive = () => {
    const presetId = `preset-${selectedPreset}`
    settingsStore.setCurrentPreset(presetId)
  }

  const preset = getCurrentPreset()
  const isActive = settingsStore.getCurrentPreset()?.id === preset?.id

  if (!preset) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FiSettings className="h-5 w-5" />
            Trading Settings
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Preset Selection */}
          <div>
            <Label className="text-sm font-medium mb-2 block">Select Preset</Label>
            <Tabs value={selectedPreset} onValueChange={(value) => setSelectedPreset(value as "1" | "2" | "3")}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="1">Preset 1</TabsTrigger>
                <TabsTrigger value="2">Preset 2</TabsTrigger>
                <TabsTrigger value="3">Preset 3</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Preset Configuration */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-lg">
                Preset {selectedPreset}
              </CardTitle>
              {!isActive && (
                <Button onClick={setAsActive} size="sm">
                  Set Active
                </Button>
              )}
              {isActive && (
                <span className="text-sm text-green-500 font-medium">● Active</span>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Preset Name */}
              <div>
                <Label>Preset Name</Label>
                <Input
                  value={preset.name}
                  onChange={(e) => updateCurrentPreset({ name: e.target.value })}
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Slippage */}
                <div>
                  <Label>Slippage (%)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={preset.slippage}
                    onChange={(e) => updateCurrentPreset({ slippage: Number(e.target.value) })}
                    className="mt-1"
                  />
                </div>

                {/* Priority */}
                <div>
                  <Label>Priority</Label>
                  <Input
                    type="number"
                    min="1"
                    max="10"
                    value={preset.priority}
                    onChange={(e) => updateCurrentPreset({ priority: Number(e.target.value) })}
                    className="mt-1"
                  />
                </div>
              </div>

              {/* Bribe */}
              <div>
                <Label>Bribe (ETH)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={preset.bribe}
                  onChange={(e) => updateCurrentPreset({ bribe: Number(e.target.value) })}
                  className="mt-1"
                />
              </div>

              {/* Auto Fee Section */}
              <div className="space-y-4 pt-4 border-t">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-base">Auto Fee</Label>
                    <p className="text-sm text-muted-foreground">
                      Automatically set gas fees based on network conditions
                    </p>
                  </div>
                  <Switch
                    checked={preset.autoFee}
                    onCheckedChange={(checked) => updateCurrentPreset({ autoFee: checked })}
                  />
                </div>

                {!preset.autoFee && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Recommended Fee (ETH)</Label>
                      <Input
                        type="number"
                        step="0.0001"
                        value={preset.recommendedFee}
                        onChange={(e) => updateCurrentPreset({ recommendedFee: Number(e.target.value) })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label>Max Fee (ETH)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={preset.maxFee}
                        onChange={(e) => updateCurrentPreset({ maxFee: Number(e.target.value) })}
                        className="mt-1"
                      />
                    </div>
                  </div>
                )}

                {preset.autoFee && (
                  <div className="p-3 bg-muted rounded-lg text-sm">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <span className="text-muted-foreground">Recommended:</span>
                        <span className="ml-2 font-medium">{preset.recommendedFee} ETH</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Max:</span>
                        <span className="ml-2 font-medium">{preset.maxFee} ETH</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  )
})

export default TradingSettingsModal