"use client"

import { WalletsProvider } from "@/providers/wallet-provider"
import { usePathname } from "next/navigation"

import { Toaster } from "@/components/ui/sonner"
import { ScrollArea } from "@/components/ui/scroll-area"
import NavMenu from "@/components/NavMenu"
import MobileBottomMenuV2 from "@/components/MobileBottomMenuV2"

import Footer from "./Footer"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()

  // Add margin-top for mobile - navbar is hidden only on detail pages
  const isSpotDetailPage = pathname.match(/^\/spot\/[^\/]+$/)
  const isLendDetailPage = pathname.match(/^\/lend-market\/[^\/]+$/)
  const shouldHideNavbarOnMobile = isSpotDetailPage || isLendDetailPage

  // If navbar is visible on mobile, add top padding; otherwise use minimal padding
  const mobileTopPadding = shouldHideNavbarOnMobile ? 'pt-2 md:pt-10' : 'pt-16 md:pt-10'

  return (
    <main className="h-screen bg-background overflow-hidden">
      <WalletsProvider>
        <NavMenu />
        <MobileBottomMenuV2 />

        <ScrollArea className="h-full [&>div>div[style]]:!block">
          <div className={`px-2 pb-20 ${mobileTopPadding} md:pb-6 w-full`}>
            {children}
            <Footer />
          </div>
        </ScrollArea>
      </WalletsProvider>
    </main>
  )
}
