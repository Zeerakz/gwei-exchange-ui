"use client"
import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState, useCallback } from "react"
import { Settings } from "lucide-react"
import { useTurnkey } from "@turnkey/react-wallet-kit"
import { usePathname } from "next/navigation"

import AuthDialog from "./AuthDialog"
import Account from "./Account"
import MobileBottomMenuV2 from "./MobileBottomMenuV2"
import { NavLink } from "./NavLink"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import CoinSearch from "./CoinSearch"
import { useStore } from "@/stores/storeProvider"
import { observer } from "mobx-react-lite"
import { cn } from "@/lib/utils"

const navLinks = [
  { href: "/spot", label: "Trade" },
  { href: "/market", label: "Market" },
  { href: "/lend-market", label: "Lend" },
  { href: "/faucet", label: "Faucet" },
  { href: "/portfolio", label: "Portfolio" },
]

export default observer(function NavMenu() {
  const { userStore } = useStore()
  const { user } = useTurnkey()
  const pathname = usePathname()
  const logoutTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const currentUserRef = useRef(user)

  currentUserRef.current = user

  // Hide navbar on mobile ONLY when on detail pages (spot/token or lend-market/token)
  const isSpotDetailPage = pathname.match(/^\/spot\/[^\/]+$/)
  const isLendDetailPage = pathname.match(/^\/lend-market\/[^\/]+$/)
  const shouldHideOnMobile = isSpotDetailPage || isLendDetailPage

  // Mobile navbar hide on scroll, show at top
  const [showMobileNav, setShowMobileNav] = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const lastScrollY = useRef(0)

  // Check if mobile on mount and resize
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }

    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Handle scroll - check ScrollArea viewports too (like MobileBottomMenuV2 does)
  const handleScroll = useCallback((e?: Event) => {
    const target = e?.target as HTMLElement | null
    const currentY = target?.scrollTop ?? window.scrollY

    if (currentY <= 10) {
      setShowMobileNav(true)
    } else if (currentY > lastScrollY.current && currentY > 50) {
      setShowMobileNav(false)
    } else if (currentY < lastScrollY.current) {
      setShowMobileNav(true)
    }

    lastScrollY.current = currentY
  }, [])

  useEffect(() => {
    if (!isMobile) return

    // Find ScrollArea viewports (like MobileBottomMenuV2)
    const scrollViewports = document.querySelectorAll('[data-radix-scroll-area-viewport]')

    if (scrollViewports.length > 0) {
      scrollViewports.forEach(viewport => {
        viewport.addEventListener('scroll', handleScroll as EventListener, { passive: true })
      })
    }

    // Also listen to window scroll as fallback
    window.addEventListener('scroll', handleScroll as EventListener, { passive: true })

    return () => {
      scrollViewports.forEach(viewport => {
        viewport.removeEventListener('scroll', handleScroll as EventListener)
      })
      window.removeEventListener('scroll', handleScroll as EventListener)
    }
  }, [isMobile, handleScroll])

  useEffect(() => {
    if (user) {
      if (logoutTimeoutRef.current) {
        clearTimeout(logoutTimeoutRef.current)
        logoutTimeoutRef.current = null
      }

      // In Turnkey v5.x, user object contains userEmail directly
      userStore.setUser({
        userId: user.userId,
        username: user.userName,
        email: user.userEmail || ""
      })
    } else if (!user && userStore.isLoggedIn) {
      if (logoutTimeoutRef.current) {
        clearTimeout(logoutTimeoutRef.current)
      }

      logoutTimeoutRef.current = setTimeout(() => {
        if (userStore.isLoggedIn && !currentUserRef.current) {
          userStore.logout()
        }
        logoutTimeoutRef.current = null
      }, 2000)
    }

    return () => {
      if (logoutTimeoutRef.current) {
        clearTimeout(logoutTimeoutRef.current)
        logoutTimeoutRef.current = null
      }
    }
  }, [user, userStore])

  return (
    <div className={cn(
      "fixed left-0 top-0 z-50 w-full bg-[#0e0e11] px-2 transition-transform duration-300",
      shouldHideOnMobile ? 'hidden md:flex' : 'flex',
      // Mobile scroll hide - only apply transform on mobile
      isMobile && !showMobileNav && "-translate-y-full"
    )}>
      <div className=" flex h-[3.5rem] w-full items-center justify-between gap-4  sm:px-4">
        <Link href="/home" className="flex items-center space-x-2 font-bold">
          <Image
            className="p-1 md:p-0"
            src="/favicon.svg"
            alt="Logo"
            width={36}
            height={18}
            priority
          />
          <div className="hidden md:flex flex-col leading-tight items-center text-center">
            <span className="uppercase tracking-[0.4em] text-lg font-black text-white">GWEI</span>
            <span className="lowercase tracking-[0.2em] text-xs text-neutral-200/85 -mt-0.5">exchange</span>
          </div>
        </Link>
        <nav className="hidden space-x-5 font-medium md:flex">
          {navLinks.map((link) => (
            <NavLink key={link.href} href={link.href}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex flex-grow items-center justify-center space-x-4">
          <CoinSearch />
        </div>

        <div className="flex items-center justify-center">
          <div className="mr-2 hidden items-center space-x-4 font-semibold md:flex">
            {userStore.isLoggedIn ? (
              <>
                <Button variant="successOutline">Deposit</Button>
                <Button variant="primaryOutline">Withdraw</Button>
                <Link href="/settings">
                  <Settings className="cursor-pointer text-gray-400 hover:text-gray-300" />
                </Link>
              </>
            ) : (
              <div title="Login required">
                <Settings className="cursor-pointer text-gray-400 hover:text-gray-300 opacity-50" />
              </div>
            )}
          </div>

          {!userStore.isLoggedIn ? <AuthDialog /> : <Account />}
        </div>
      </div>
    </div>
  )
});
