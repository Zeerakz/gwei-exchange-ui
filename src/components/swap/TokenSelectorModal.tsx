"use client"

import React, { useState, useMemo, useEffect, useCallback } from "react"
import { Search, X, Shield, ShieldAlert, ShieldCheck, Clock, Wallet, Copy } from "lucide-react"
import { TokenInfo, getTokenListForNetwork, formatTokenAmount } from "@/config/tokens"
import networkStore from "@/stores/networkStore"
import { useWallets } from "@/providers/wallet-provider"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { Address } from "viem"
import useMediaQuery from "@/hooks/useMediaQuery"
import { useTokenBalances, type TokenBalance } from "@/hooks/api/useTokenBalances"
import { useTokensMarket } from "@/hooks/api/useMarketData"

const RECENT_TOKENS_KEY = "gwei_recent_tokens"
const MAX_RECENT_TOKENS = 6

interface TokenWithBalance extends TokenInfo {
  balance?: bigint
  formattedBalance?: string
  usdValue?: number
}

interface TokenSelectorModalProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (token: TokenInfo) => void
  excludeToken?: string
}

// Truncate address for display
const truncateAddress = (address: string) => {
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

// Get security level color and icon
const getSecurityInfo = (token: TokenInfo) => {
  // For now, use a simple heuristic based on token properties
  // In production, this should come from a security API
  const isVerified = token.symbol === "USDC" || token.symbol === "USDT" ||
                     token.symbol === "WETH" || token.symbol === "WBTC" ||
                     token.symbol === "MON" || token.symbol === "WMON"

  if (isVerified) {
    return { level: "verified", color: "text-green-500", Icon: ShieldCheck }
  }

  // Check if it's a known token (has logo)
  if (token.logoUrl) {
    return { level: "known", color: "text-blue-500", Icon: Shield }
  }

  return { level: "unknown", color: "text-yellow-500", Icon: ShieldAlert }
}

// Load recent tokens from localStorage
const loadRecentTokens = (): string[] => {
  if (typeof window === "undefined") return []
  try {
    const saved = localStorage.getItem(RECENT_TOKENS_KEY)
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

// Save recent token to localStorage
const saveRecentToken = (address: string) => {
  if (typeof window === "undefined") return
  try {
    const recent = loadRecentTokens()
    const filtered = recent.filter(a => a.toLowerCase() !== address.toLowerCase())
    const updated = [address, ...filtered].slice(0, MAX_RECENT_TOKENS)
    localStorage.setItem(RECENT_TOKENS_KEY, JSON.stringify(updated))
  } catch {
    // Ignore localStorage errors
  }
}

export function TokenSelectorModal({
  isOpen,
  onClose,
  onSelect,
  excludeToken
}: TokenSelectorModalProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [recentAddresses, setRecentAddresses] = useState<string[]>([])
  const { state } = useWallets()
  const { selectedAccount } = state
  const walletAddress = selectedAccount?.address
  const isMobile = useMediaQuery("(max-width: 768px)")

  // Token list: starts with essential tokens, expands to full list after API sync.
  // Industry standard: token selector fetches its own data on open (like Uniswap/1inch).
  const [currentTokenList, setCurrentTokenList] = useState<TokenInfo[]>(() =>
    getTokenListForNetwork(networkStore.currentNetwork)
  )

  // Fetch full token list from backend when modal opens.
  // useTokensMarket's internal useEffect calls syncTokensFromAPI() which populates
  // the hybrid token registry. Our useEffect below runs after it (React hook order
  // guarantee), so getTokenListForNetwork() will return all tokens.
  const { data: _marketData } = useTokensMarket(
    undefined,
    { enabled: isOpen, network: networkStore.currentNetwork, staleTime: 5 * 60 * 1000 }
  )

  useEffect(() => {
    setCurrentTokenList(getTokenListForNetwork(networkStore.currentNetwork))
  }, [_marketData, networkStore.currentNetwork])

  // ✅ Use React Query for balance fetching (shared cache, no redundant fetches!)
  const { data: balanceData, isLoading: isLoadingBalances } = useTokenBalances({
    address: walletAddress as Address,
    network: networkStore.currentNetwork,
    enabled: !!walletAddress && isOpen, // Only fetch when modal is open AND wallet connected
  })

  // Convert API response to lookup map for quick access
  const tokenBalances = useMemo(() => {
    const balanceMap: Record<string, bigint> = {}
    if (balanceData?.balances) {
      for (const bal of balanceData.balances) {
        if (bal.balance && bal.balance !== "0") {
          balanceMap[bal.tokenAddress.toLowerCase()] = BigInt(bal.balance)
        }
      }
    }
    return balanceMap
  }, [balanceData])

  // Load recent tokens on mount
  useEffect(() => {
    setRecentAddresses(loadRecentTokens())
  }, [isOpen])

  // Get recent tokens for chips (shown regardless of balance, not filtered by search)
  const recentTokensChips = useMemo(() => {
    if (searchQuery) return [] // Hide when searching

    return recentAddresses
      .map(addr => currentTokenList.find(t =>
        t.address.toLowerCase() === addr.toLowerCase()
      ))
      .filter((t): t is TokenInfo => t !== undefined && t.symbol !== excludeToken)
      .slice(0, MAX_RECENT_TOKENS)
  }, [recentAddresses, currentTokenList, excludeToken, searchQuery])

  // Sort and filter tokens
  const { tokensWithBalance, otherTokens } = useMemo(() => {
    const withBalance: TokenWithBalance[] = []
    const others: TokenWithBalance[] = []

    currentTokenList.forEach(token => {
      // Exclude the specified token
      if (excludeToken && token.symbol === excludeToken) {
        return
      }

      // Filter by search query
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        const matches =
          token.symbol.toLowerCase().includes(query) ||
          token.name.toLowerCase().includes(query) ||
          token.address.toLowerCase().includes(query)
        if (!matches) return
      }

      const balance = tokenBalances[token.address.toLowerCase()]
      const tokenWithBalance: TokenWithBalance = {
        ...token,
        balance,
        formattedBalance: balance ? formatTokenAmount(balance, token.decimals, 4) : undefined
      }

      if (balance && balance > 0n) {
        withBalance.push(tokenWithBalance)
      } else {
        others.push(tokenWithBalance)
      }
    })

    // Sort by balance (highest first)
    withBalance.sort((a, b) => {
      if (!a.balance || !b.balance) return 0
      return a.balance > b.balance ? -1 : 1
    })

    return {
      tokensWithBalance: withBalance,
      otherTokens: others
    }
  }, [currentTokenList, searchQuery, excludeToken, tokenBalances])

  const handleSelect = (token: TokenInfo) => {
    saveRecentToken(token.address)
    onSelect(token)
    setSearchQuery("")
  }

  const handleClose = () => {
    setSearchQuery("")
    onClose()
  }

  const copyAddress = useCallback((e: React.MouseEvent, address: string) => {
    e.stopPropagation()
    navigator.clipboard.writeText(address)
  }, [])

  // Token row component
  const TokenRow = ({ token }: { token: TokenWithBalance }) => {
    const security = getSecurityInfo(token)
    const SecurityIcon = security.Icon

    return (
      <button
        onClick={() => handleSelect(token)}
        className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-card3 transition-colors text-left group"
      >
        {/* Token Logo */}
        <div className="relative">
          {token.logoUrl ? (
            <img
              src={token.logoUrl}
              alt={token.symbol}
              className="w-10 h-10 rounded-full"
              onError={(e) => {
                const img = e.target as HTMLImageElement
                img.src = ""
                img.className = "hidden"
              }}
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-card3 flex items-center justify-center text-sm font-medium">
              {token.symbol.slice(0, 2)}
            </div>
          )}
          {/* Security badge */}
          <div className={cn("absolute -bottom-0.5 -right-0.5 p-0.5 rounded-full bg-card2", security.color)}>
            <SecurityIcon className="w-3 h-3" />
          </div>
        </div>

        {/* Token Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium">{token.symbol}</span>
            {token.formattedBalance && (
              <span className="text-xs text-green-500 bg-green-500/10 px-1.5 py-0.5 rounded">
                {token.formattedBalance}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="truncate">{token.name}</span>
          </div>
          {/* Address row */}
          <div className="flex items-center gap-1 mt-0.5">
            <span className="text-[10px] text-muted-foreground font-mono">
              {truncateAddress(token.address)}
            </span>
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => copyAddress(e, token.address)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') copyAddress(e as any, token.address) }}
              className="p-0.5 hover:bg-white/10 rounded opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              title="Copy address"
            >
              <Copy className="w-3 h-3 text-muted-foreground" />
            </span>
          </div>
        </div>

        {/* Balance on right */}
        {token.formattedBalance && (
          <div className="text-right">
            <div className="text-sm font-medium">{token.formattedBalance}</div>
            <div className="text-xs text-muted-foreground">{token.symbol}</div>
          </div>
        )}
      </button>
    )
  }

  const hasResults = tokensWithBalance.length > 0 || otherTokens.length > 0

  // Shared content for both mobile and desktop
  const modalContent = (
    <>
      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search name, symbol, or paste address"
          className="pl-10 bg-card3 border-0"
          autoFocus={!isMobile}
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Recent Tokens - Horizontal Chips (single row) */}
      {recentTokensChips.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 px-1 py-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>Recent</span>
          </div>
          <ScrollArea className="w-full whitespace-nowrap">
            <div className="flex gap-2 pb-2">
              {recentTokensChips.map((token) => (
                <button
                  key={token.address}
                  onClick={() => handleSelect(token)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-card3 hover:bg-card3/80 transition-colors flex-shrink-0"
                >
                  {token.logoUrl ? (
                    <img
                      src={token.logoUrl}
                      alt={token.symbol}
                      className="w-5 h-5 rounded-full"
                      onError={(e) => {
                        const img = e.target as HTMLImageElement
                        img.style.display = 'none'
                      }}
                    />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-card2 flex items-center justify-center text-[10px] font-medium">
                      {token.symbol.slice(0, 2)}
                    </div>
                  )}
                  <span className="text-sm font-medium">{token.symbol}</span>
                </button>
              ))}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
      )}

      {/* Token List */}
      <ScrollArea className={cn("pr-4", isMobile ? "flex-1" : "h-[350px]")}>
        <div className="space-y-1">
          {hasResults ? (
            <>
              {/* Tokens with Balance */}
              {tokensWithBalance.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground">
                    <Wallet className="w-3 h-3" />
                    <span>Your Tokens</span>
                  </div>
                  {tokensWithBalance.map((token) => (
                    <TokenRow key={token.address} token={token} />
                  ))}
                </div>
              )}

              {/* Other Tokens */}
              {otherTokens.length > 0 && (
                <div>
                  {tokensWithBalance.length > 0 && (
                    <div className="flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground">
                      <span>All Tokens</span>
                    </div>
                  )}
                  {otherTokens.map((token) => (
                    <TokenRow key={token.address} token={token} />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-center text-muted-foreground py-8">
              <p>No tokens found</p>
              {searchQuery && searchQuery.startsWith("0x") && searchQuery.length === 42 && (
                <p className="text-xs mt-2">
                  Token not in list. Import coming soon.
                </p>
              )}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Security Legend */}
      <div className="flex items-center justify-center gap-4 pt-2 border-t border-border/30 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-1">
          <ShieldCheck className="w-3 h-3 text-green-500" />
          <span>Verified</span>
        </div>
        <div className="flex items-center gap-1">
          <Shield className="w-3 h-3 text-blue-500" />
          <span>Known</span>
        </div>
        <div className="flex items-center gap-1">
          <ShieldAlert className="w-3 h-3 text-yellow-500" />
          <span>Unknown</span>
        </div>
      </div>
    </>
  )

  // Mobile: Fullscreen Drawer
  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={handleClose}>
        <DrawerContent className="h-[100dvh] max-h-[100dvh] rounded-none" hideHandle>
          <DrawerHeader className="border-b border-border/30 pb-2">
            <div className="flex items-center justify-between">
              <DrawerTitle className="flex items-center gap-2">
                Select Token
                {isLoadingBalances && (
                  <span className="text-xs text-muted-foreground font-normal">(Loading...)</span>
                )}
              </DrawerTitle>
              <button
                onClick={handleClose}
                className="p-2 rounded-full hover:bg-card3 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </DrawerHeader>
          <div className="flex flex-col flex-1 overflow-hidden p-4 gap-3">
            {modalContent}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  // Desktop: Dialog
  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md bg-card2 border-card3">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Select Token
            {isLoadingBalances && (
              <span className="text-xs text-muted-foreground font-normal">(Loading balances...)</span>
            )}
          </DialogTitle>
        </DialogHeader>
        {modalContent}
      </DialogContent>
    </Dialog>
  )
}
