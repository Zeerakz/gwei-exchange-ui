// components/Layout/MobileBottomMenuV2.tsx
"use client"

import React, { useEffect, useState, useRef, useCallback } from "react"
import { usePathname, useRouter } from "next/navigation"
import { observer } from "mobx-react-lite"
import { subMenuItems } from "@/static/menuData"
import { useStore } from "@/stores/storeProvider"
import AuthDialog from "@/components/AuthDialog"
// Update icons if needed
import { AiOutlineSwap } from "react-icons/ai"
import {
  FiChevronRight,
  FiHome,
  FiPieChart,
  FiSearch,
  FiShare,
  FiLogIn,
} from "react-icons/fi"

const MobileBottomMenuV2: React.FC = observer(() => {
  const router = useRouter()
  const pathname = usePathname()
  const { userStore } = useStore()
  const [isOpaque, setIsOpaque] = useState(false)
  const lastScrollYRef = useRef(0) // Use ref instead of state to avoid closure issue
  const [selectedMenu, setSelectedMenu] = useState<string>("")
  const [selectedSubMenu, setSelectedSubMenu] = useState<string>("")
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  // Define tab cycles for each page - use base page names for dynamic paths
  const tabCycles = {
    "spot": ["trade", "transactions", "tables"],
    "lend-market": ["lend", "chart", "transaction"]
  }

  // Track current tab in state to avoid async URL read issues
  const [currentTabState, setCurrentTabState] = useState<Record<string, string>>({})

  // Map menu keys to their base page paths for route detection
  const getBasePageKey = (menuKey: string) => {
    if (menuKey.startsWith("spot")) return "spot"
    if (menuKey === "lend-market") return "lend-market"
    return menuKey
  }

  // Initialize tab state from URL on mount and pathname change
  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search)
      const tabParam = urlParams.get("tab")?.trim().toLowerCase()

      // Determine which page we're on
      const pageKey = pathname.split("/")[1]
      if (pageKey && tabCycles[pageKey as keyof typeof tabCycles]) {
        const cycles = tabCycles[pageKey as keyof typeof tabCycles]
        const validTab = tabParam && cycles.includes(tabParam) ? tabParam : cycles[0]
        setCurrentTabState(prev => ({ ...prev, [pageKey]: validTab }))
      }
    }
  }, [pathname])

  // Function to get current tab - use state first, fallback to URL
  const getCurrentTabMode = (pageKey: string) => {
    // First check state
    if (currentTabState[pageKey]) {
      return currentTabState[pageKey]
    }

    // Fallback to URL
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search)
      const tabParam = urlParams.get("tab")?.trim().toLowerCase()
      const cycles = tabCycles[pageKey as keyof typeof tabCycles]

      if (tabParam && cycles?.includes(tabParam)) {
        return tabParam
      }
      return cycles?.[0] || "trade"
    }
    return tabCycles[pageKey as keyof typeof tabCycles]?.[0] || "trade"
  }

  // Function to cycle to next tab
  const getNextTab = (pageKey: string, currentTab: string) => {
    const cycles = tabCycles[pageKey as keyof typeof tabCycles]
    if (!cycles || cycles.length === 0) return null

    const normalizedTab = currentTab?.trim().toLowerCase() || ""
    const currentIndex = cycles.indexOf(normalizedTab)

    if (currentIndex === -1) {
      return cycles[0]
    }

    const nextIndex = (currentIndex + 1) % cycles.length
    return cycles[nextIndex]
  }

  // Function to update tab mode via URL params or postMessage
  const updateTabMode = (pageKey: string, newTab: string) => {
    if (typeof window !== "undefined") {
      // Update state immediately
      setCurrentTabState(prev => ({ ...prev, [pageKey]: newTab }))

      // Update URL using history API directly for immediate update
      const url = new URL(window.location.href)
      url.searchParams.set("tab", newTab)
      const newUrl = url.pathname + url.search
      window.history.replaceState(window.history.state, "", newUrl)

      // Also try postMessage for page to listen
      window.postMessage({ type: "TAB_CHANGE", tab: newTab }, window.location.origin)
    }
  }

  const handleMenuClick = (menu: any) => {
    // Check if portfolio requires login - handled by AuthDialog now
    if (menu.key === "portfolio" && !userStore.isLoggedIn) {
      return // Let AuthDialog handle the login flow
    }
    
    // Check if user is already on this page and it has tab modes
    const basePageKey = getBasePageKey(menu.key)
    const isAlreadyOnPage = pathname.startsWith(`/${basePageKey}`)
    const hasTabModes = basePageKey in tabCycles
    
    if (isAlreadyOnPage && hasTabModes) {
      // Cycle through tabs instead of navigating
      const currentTab = getCurrentTabMode(basePageKey)
      const nextTab = getNextTab(basePageKey, currentTab || "")
      console.log('[MobileMenu] Tab cycle:', { basePageKey, currentTab, nextTab, cycles: tabCycles[basePageKey as keyof typeof tabCycles] })
      if (nextTab) {
        updateTabMode(basePageKey, nextTab)
      }
    } else {
      // Normal navigation
      setSelectedMenu(menu.key)
      setSelectedSubMenu(menu.items[0]?.key || "")
      router.push(`/${menu.key}`)
    }
    setIsDrawerOpen(false)
  }

  const handleSubMenuClick = (subMenu: any) => {
    // Check if portfolio submenu requires login
    if (selectedMenu === "portfolio" && !userStore.isLoggedIn) {
      // Redirect to home and show login requirement
      router.push("/home")
      setIsDrawerOpen(false)
      return
    }
    
    setSelectedSubMenu(subMenu.key)
    router.push(`/${selectedMenu}/${subMenu.key}`)
    setIsDrawerOpen(false)
  }

  const toggleDrawer = () => {
    setIsDrawerOpen(!isDrawerOpen)
  }

  const toggleSubMenu = (menu: string) => {
    setSelectedSubMenu(selectedSubMenu === menu ? "" : menu)
  }

  const handleScroll = useCallback((e: Event) => {
    const target = e.target as HTMLElement
    const currentScrollY = target.scrollTop || window.scrollY
    const scrollHeight = target.scrollHeight || document.documentElement.scrollHeight
    const clientHeight = target.clientHeight || document.documentElement.clientHeight
    const lastScrollY = lastScrollYRef.current

    const isAtBottom = currentScrollY + clientHeight >= scrollHeight - 5

    if (isAtBottom) {
      setIsOpaque(false) // Show menu when at bottom
    } else if (currentScrollY > lastScrollY && currentScrollY > 50) {
      setIsOpaque(true) // Hide on scroll down
    } else if (currentScrollY < lastScrollY) {
      setIsOpaque(false) // Show on scroll up
    }

    lastScrollYRef.current = currentScrollY
  }, [])

  const handleTouchStart = () => {
    setIsOpaque(false)
  }

  useEffect(() => {
    // Find ALL ScrollArea viewports (main layout + sub-areas like tables)
    const scrollViewports = document.querySelectorAll('[data-radix-scroll-area-viewport]')

    if (scrollViewports.length > 0) {
      // Attach scroll listener to all scroll areas
      scrollViewports.forEach(viewport => {
        viewport.addEventListener("scroll", handleScroll as EventListener)
      })
    } else {
      // Fallback to window if no ScrollArea found
      window.addEventListener("scroll", handleScroll as EventListener)
    }

    window.addEventListener("touchstart", handleTouchStart)

    return () => {
      if (scrollViewports.length > 0) {
        scrollViewports.forEach(viewport => {
          viewport.removeEventListener("scroll", handleScroll as EventListener)
        })
      } else {
        window.removeEventListener("scroll", handleScroll as EventListener)
      }
      window.removeEventListener("touchstart", handleTouchStart)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleScroll, handleTouchStart])

  // Set active menu based on current path
  useEffect(() => {
    if (pathname) {
      // Extract the first part of the path (e.g., /spot/btc-usdt -> spot)
      const mainPath = pathname.split("/")[1]

      // Find the menu that matches the main path
      const activeMenu = subMenuItems.find((menu) => menu.key === mainPath)
      if (activeMenu) {
        setSelectedMenu(activeMenu.key)

        // Extract the second part of the path for submenu (e.g., /spot/btc-usdt -> btc-usdt)
        const subPath = pathname.split("/")[2]

        // If there's a submenu path, set it as active
        if (subPath) {
          const activeSubMenu = activeMenu.items.find(
            (item) => item.key === subPath
          )
          if (activeSubMenu) {
            setSelectedSubMenu(activeSubMenu.key)
          }
        } else {
          // If no submenu path, default to the first submenu item
          setSelectedSubMenu(activeMenu.items[0]?.key || "")
        }
      }
    }
  }, [pathname])

  return (
    <>
      <div
        className={`fixed bottom-3 left-3 right-3 z-50 flex items-center justify-around rounded-full border-[1px] border-white/20 bg-white/10 p-[4px] text-black/80 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-black/20 dark:text-white/80 md:hidden transition-all duration-300 ease-in-out ${isOpaque ? "opacity-0 pointer-events-none translate-y-20" : "opacity-100 translate-y-0"}`}
      >
        {subMenuItems.map((menu) => {
          const isProtected = menu.key === "portfolio"
          const isDisabled = isProtected && !userStore.isLoggedIn
          // Fix active state detection for dynamic paths
          const basePageKey = getBasePageKey(menu.key)
          const isActive = pathname.startsWith(`/${basePageKey}`)
          
          // If portfolio and not logged in, wrap in AuthDialog
          if (menu.key === "portfolio" && !userStore.isLoggedIn) {
            return (
              <AuthDialog
                key={menu.key}
                trigger={
                  <button
                    className={`
                      flex flex-col items-center relative
                      transition-all duration-300 ease-out
                      rounded-full px-4 py-1
                      hover:scale-105 active:scale-90
                      hover:text-yellow-400/80 hover:bg-white/5
                      ${isActive ? "text-yellow-500 bg-white/10" : ""}
                    `}
                  >
                    <div className={`transition-transform duration-300 ${isActive ? "animate-bounce-once" : ""}`}>
                      <FiLogIn className="h-3.5 w-3.5" />
                    </div>
                    <span className="mt-1 text-[10px]">Login</span>
                  </button>
                }
              />
            )
          }
          
          return (
            <button
              key={menu.key}
              onClick={() => handleMenuClick(menu)}
              className={`
                flex flex-col items-center relative
                transition-all duration-300 ease-out
                active:scale-90
                rounded-full px-4 py-1
                ${isActive
                  ? "text-yellow-500 bg-white/10"
                  : "text-current hover:text-yellow-400/80 hover:scale-105 hover:bg-white/5"
                }
              `}
            >
              {/* Icon with bounce animation when active */}
              <div className={`transition-transform duration-300 ${isActive ? "animate-bounce-once" : ""}`}>
                {menu.key === "portfolio" && <FiPieChart className="h-3.5 w-3.5" />}
                {menu.key === "market" && <FiSearch className="h-3.5 w-3.5" />}
                {menu.key === "swap" && <AiOutlineSwap className="h-3.5 w-3.5" />}
                {menu.key.startsWith("spot") && <FiChevronRight className="h-3.5 w-3.5" />}
                {menu.key === "lend-market" && <FiShare className="h-3.5 w-3.5" />}
                {menu.key === "home" && <FiHome className="h-3.5 w-3.5" />}
              </div>

              {/* Label with fade animation */}
              <span className={`mt-1 text-[10px] transition-all duration-300 ${
                isActive ? "font-semibold" : "font-normal"
              }`}>
                {menu.text}
              </span>
            </button>
          )
        })}
      </div>

      {isDrawerOpen && (
        <div className="fixed inset-0 z-40 bg-black bg-opacity-50">
          <div className="bg-secondary-dark-500 fixed bottom-0 right-0 top-0 z-50 mt-12 w-full overflow-y-hidden p-4 text-white">
            <ul>
              {subMenuItems.map((menu) => {
                const isProtected = menu.key === "portfolio"
                const isDisabled = isProtected && !userStore.isLoggedIn
                // Fix active state detection for dynamic paths
                const basePageKey = getBasePageKey(menu.key)
                const isActive = pathname.startsWith(`/${basePageKey}`)
                
                // If portfolio and not logged in, wrap in AuthDialog
                if (menu.key === "portfolio" && !userStore.isLoggedIn) {
                  return (
                    <li key={menu.key} className="mb-4">
                      <AuthDialog
                        trigger={
                          <div
                            className={`mb-2 flex cursor-pointer items-center text-lg font-bold ${
                              isActive ? "text-yellow-500" : ""
                            }`}
                          >
                            Login
                          </div>
                        }
                      />
                    </li>
                  )
                }
                
                return (
                  <li key={menu.key} className="mb-4">
                    <div
                      className={`mb-2 flex cursor-pointer items-center text-lg font-bold ${
                        isActive ? "text-yellow-500" : ""
                      }`}
                      onClick={() => toggleSubMenu(menu.key)}
                    >
                      {menu.text}
                    </div>
                    {selectedSubMenu === menu.key && (
                      <ul className="ml-4">
                        {menu.items.map((subItem) => (
                          <li
                            key={subItem.key}
                            onClick={() => handleSubMenuClick(subItem)}
                            className={`mb-2 flex cursor-pointer items-center ${
                              pathname.startsWith(`/${menu.key}/${subItem.key}`) ? "text-yellow-500" : ""
                            } ${isDisabled ? "opacity-50" : ""}`}
                            title={isDisabled ? "Login required" : undefined}
                          >
                            <FiLogIn className="mr-2" />
                            {subItem.text}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}
    </>
  )
})

export default MobileBottomMenuV2
