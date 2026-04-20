"use client"

import { useEffect } from "react"
import { observer } from "mobx-react-lite"
import { ChevronDown, Check, Globe } from "lucide-react"
import networkStore from "@/stores/networkStore"
import { NetworkKey } from "@/config/network"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface NetworkSwitcherProps {
  variant?: "navbar" | "settings"
  className?: string
}

/**
 * NetworkSwitcher - Switch between Monad Mainnet and Testnet
 *
 * Two variants:
 * - navbar: Compact dropdown for navbar
 * - settings: Full card for settings page
 */
const NetworkSwitcher: React.FC<NetworkSwitcherProps> = observer(({
  variant = "navbar",
  className
}) => {
  // Initialize network store on mount
  useEffect(() => {
    networkStore.init()
  }, [])

  const handleNetworkChange = (network: NetworkKey) => {
    if (network !== networkStore.currentNetwork) {
      networkStore.setNetwork(network)
    }
  }

  if (variant === "settings") {
    return (
      <div className={cn("space-y-3", className)}>
        <h3 className="font-semibold sm:text-lg">Network</h3>
        <div className="grid gap-2">
          {networkStore.availableMonadNetworks.map((network) => (
            <button
              key={network.key}
              onClick={() => handleNetworkChange(network.key)}
              className={cn(
                "flex items-center justify-between rounded-lg border p-4 transition-colors",
                networkStore.currentNetwork === network.key
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-muted/50"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full",
                  network.isTestnet
                    ? "bg-amber-500/10 text-amber-500"
                    : "bg-emerald-500/10 text-emerald-500"
                )}>
                  <Globe className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <div className="font-medium">{network.displayName}</div>
                  <div className="text-xs text-muted-foreground">
                    Chain ID: {network.chain.id}
                  </div>
                </div>
              </div>
              {networkStore.currentNetwork === network.key && (
                <Check className="h-5 w-5 text-primary" />
              )}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Switching networks will reload the page to refresh all data.
        </p>
      </div>
    )
  }

  // Navbar variant
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "flex items-center gap-1.5 px-2 h-8",
            networkStore.isTestnet
              ? "text-amber-500 hover:text-amber-400"
              : "text-emerald-500 hover:text-emerald-400",
            className
          )}
        >
          <span className={cn(
            "h-2 w-2 rounded-full",
            networkStore.isTestnet ? "bg-amber-500" : "bg-emerald-500"
          )} />
          <span className="hidden sm:inline text-xs font-medium">
            {networkStore.isTestnet ? "Testnet" : "Mainnet"}
          </span>
          <ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {networkStore.availableMonadNetworks.map((network) => (
          <DropdownMenuItem
            key={network.key}
            onClick={() => handleNetworkChange(network.key)}
            className="flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className={cn(
                "h-2 w-2 rounded-full",
                network.isTestnet ? "bg-amber-500" : "bg-emerald-500"
              )} />
              <span>{network.displayName}</span>
            </div>
            {networkStore.currentNetwork === network.key && (
              <Check className="h-4 w-4 text-primary" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
})

export default NetworkSwitcher
