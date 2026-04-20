// components/CryptoDropdownPopover.tsx
"use client"

import { useState, useEffect } from 'react'
import { observer } from 'mobx-react-lite'
import { ChevronDown, Star } from "lucide-react"
import { usePathname } from "next/navigation"

import { useStore } from "@/stores/storeProvider"
import useMediaQuery from "@/hooks/useMediaQuery"
import { getCoinIcon } from "@/utils/portfolioData"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { VisuallyHidden } from "@radix-ui/react-visually-hidden"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

import CryptoTabs from "./CryptoTabs"

const CryptoDropdownPopover = observer(() => {
  const { selectedCoinStore } = useStore()
  const isMobile = useMediaQuery("(max-width: 768px)")
  const pathname = usePathname()
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false)
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [isOpen, setIsOpen] = useState(false)

  // Close the popover/drawer when a coin is selected
  const handleSelect = () => {
    setIsOpen(false)
  }

  // Default favorites
  const DEFAULT_FAVORITES = [
    'spot-WMON',
    'lend-WMON',
    'pool-WMON'
  ]

  // Load favorites from localStorage or backend (prepared for future backend integration)
  useEffect(() => {
    const loadFavorites = async () => {
      try {
        // TODO: Replace with backend API call when ready
        // const response = await fetch('/api/user/favorites')
        // const backendFavorites = await response.json()

        // For now, use localStorage
        const storedFavorites = localStorage.getItem('coinFavorites')
        if (storedFavorites) {
          const parsed = JSON.parse(storedFavorites)
          setFavorites(new Set(parsed))
        } else {
          // Set default favorites if none exist
          const defaultFavs = new Set(DEFAULT_FAVORITES)
          setFavorites(defaultFavs)
          localStorage.setItem('coinFavorites', JSON.stringify(DEFAULT_FAVORITES))
        }
      } catch (e) {
        console.error('Failed to load favorites:', e)
        // Fallback to defaults on error
        setFavorites(new Set(DEFAULT_FAVORITES))
      }
    }

    loadFavorites()
  }, [])

  // Save favorites (prepared for backend sync)
  const updateFavorites = async (newFavorites: Set<string>) => {
    setFavorites(newFavorites)

    // Save to localStorage (will be kept as fallback even with backend)
    localStorage.setItem('coinFavorites', JSON.stringify(Array.from(newFavorites)))

    // TODO: Sync with backend when ready
    // try {
    //     await fetch('/api/user/favorites', {
    //         method: 'POST',
    //         headers: { 'Content-Type': 'application/json' },
    //         body: JSON.stringify({ favorites: Array.from(newFavorites) })
    //     })
    // } catch (e) {
    //     console.error('Failed to sync favorites with backend:', e)
    // }
  }

  // Toggle favorite for a specific coin
  const toggleFavorite = (coinId: string) => {
    const newFavorites = new Set(favorites)
    if (newFavorites.has(coinId)) {
      newFavorites.delete(coinId)
    } else {
      newFavorites.add(coinId)
    }
    updateFavorites(newFavorites)
  }

  // Toggle show favorites only
  const toggleShowFavoritesOnly = () => {
    setShowFavoritesOnly(!showFavoritesOnly)
  }

  // Determine which page we're on to set default tab
  const getCurrentPage = () => {
    if (pathname.startsWith('/spot')) return 'spot'
    if (pathname.startsWith('/lend-market')) return 'lending'
    if (pathname.startsWith('/pool')) return 'pool'
    return 'spot' // default
  }

  // Get display symbol - use selectedCoin if available, otherwise try to get from URL
  const displaySymbol = selectedCoinStore.selectedCoin?.symbol || 'WMON'
  const displayName = selectedCoinStore.selectedCoin?.name || 'Wrapped Monad'
  // Logo: prefer API logo from selectedCoin (set via syncWithUrl), fallback to hardcoded
  const displayLogo = selectedCoinStore.selectedCoin?.logo || getCoinIcon(displaySymbol)

  const TriggerButton = (
    <Button variant="outline" className="bg-card3">
      <img
        alt={`${displayName} logo`}
        className="mr-2 h-6 w-6 rounded-full"
        src={displayLogo}
        onError={(e) => { e.currentTarget.src = getCoinIcon(displaySymbol) }}
      />
      <span className="me-1">{displaySymbol}</span>
      <ChevronDown className="h-6 w-4" />
    </Button>
  )

  return isMobile ? (
    <Drawer open={isOpen} onOpenChange={setIsOpen}>
      <DrawerTrigger asChild>{TriggerButton}</DrawerTrigger>
      <DrawerContent className="mt-auto h-[100%] p-3">
        <VisuallyHidden>
          <DrawerTitle>Select Token</DrawerTitle>
        </VisuallyHidden>
        <CryptoTabs
          defaultTab={getCurrentPage()}
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          showFavoritesOnly={showFavoritesOnly}
          toggleShowFavoritesOnly={toggleShowFavoritesOnly}
          onSelect={handleSelect}
        />
        <DrawerFooter className="">
          <DrawerClose asChild>
            <Button variant="secondary" className="w-full">
              Close
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  ) : (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>{TriggerButton}</PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={4}
        className="w-[86vw] p-4 md:w-[700px]"
      >
        <CryptoTabs
          defaultTab={getCurrentPage()}
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          showFavoritesOnly={showFavoritesOnly}
          toggleShowFavoritesOnly={toggleShowFavoritesOnly}
          onSelect={handleSelect}
        />
      </PopoverContent>
    </Popover>
  )
})

export default CryptoDropdownPopover
