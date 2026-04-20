"use client"

import { useState } from "react"
import Image from "next/image"
import { getCoinIcon, getAddressColor } from "@/utils/portfolioData"

// Trust Wallet community-maintained token logo CDN
// Covers many EVM tokens; gracefully 404s if token or chain not listed yet
const TRUST_WALLET_CDN = 'https://assets.trustwallet.com/blockchains/monad/assets'

function getTrustWalletLogoUrl(address: string): string {
  // Trust Wallet uses checksummed addresses; lowercase fallback also accepted on most CDN mirrors
  return `${TRUST_WALLET_CDN}/${address}/logo.png`
}

interface TokenImageProps {
  src?: string | null
  symbol: string
  address?: string | null  // Token contract address — enables Trust Wallet CDN fallback
  size?: number
  className?: string
  alt?: string
}

export function TokenImage({ src, symbol, address, size = 24, className = "", alt }: TokenImageProps) {
  // Fallback priority: src → Trust Wallet CDN (if address given) → getCoinIcon
  const [imgSrc, setImgSrc] = useState(src || getCoinIcon(symbol))
  const [fallbackStep, setFallbackStep] = useState(0)

  const handleError = () => {
    if (fallbackStep === 0 && address) {
      // Step 1: Try Trust Wallet CDN
      setFallbackStep(1)
      setImgSrc(getTrustWalletLogoUrl(address))
    } else if (fallbackStep <= 1) {
      // Step 2: Static icon from getCoinIcon
      setFallbackStep(2)
      setImgSrc(getCoinIcon(symbol))
    } else {
      // Step 3: All image sources failed — show identicon
      setFallbackStep(3)
    }
  }

  // Final fallback: colored circle with first letter (identicon)
  if (fallbackStep >= 3) {
    const bgColor = address ? getAddressColor(address) : '#6366f1'
    const letter = (symbol || '?')[0].toUpperCase()
    return (
      <div
        className={`rounded-full flex items-center justify-center text-white font-bold ${className}`}
        style={{ backgroundColor: bgColor, width: size, height: size, fontSize: size * 0.4 }}
      >
        {letter}
      </div>
    )
  }

  // For non-http sources or data URIs, use regular img
  if (!imgSrc || imgSrc.startsWith("data:") || imgSrc.startsWith("/")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imgSrc || getCoinIcon(symbol)}
        alt={alt || symbol}
        width={size}
        height={size}
        className={`rounded-full ${className}`}
        onError={handleError}
      />
    )
  }

  return (
    <Image
      src={imgSrc}
      alt={alt || symbol}
      width={size}
      height={size}
      className={`rounded-full ${className}`}
      onError={handleError}
      unoptimized
    />
  )
}
