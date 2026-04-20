"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import clsx from "clsx"

export function NavLink({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  
  // Enhanced active state detection to handle dynamic paths
  const isActive = (() => {
    // Handle exact matches first
    if (pathname === href) return true
    
    // Handle base path matches (e.g., /spot should match /spot/any-token)
    if (pathname.startsWith(href + "/")) return true
    
    return false
  })()

  return (
    <Link
      href={href}
      className={clsx(
        "transition-opacity",
        isActive ? "text-white opacity-100" : "opacity-50 hover:opacity-100"
      )}
    >
      {children}
    </Link>
  )
}
