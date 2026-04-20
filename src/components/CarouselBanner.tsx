"use client"

import { useRef, useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import Autoplay from "embla-carousel-autoplay"
import { X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CardContent } from "@/components/ui/card"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel"

const CarouselBanner: React.FC = () => {
  const plugin = useRef<any>(Autoplay({ delay: 2500, stopOnInteraction: false }))
  const bannerRef = useRef<HTMLDivElement>(null)
  const [isClosed, setIsClosed] = useState(false)

  // Intersection Observer to auto-close when out of view
  useEffect(() => {
    if (isClosed) return

    const currentRef = bannerRef.current
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          // If banner is out of view (not intersecting)
          if (!entry.isIntersecting) {
            setIsClosed(true)
          }
        })
      },
      {
        threshold: 0, // Trigger when any part leaves viewport
        rootMargin: "-100px 0px 0px 0px" // Add some buffer before triggering
      }
    )

    if (currentRef) {
      observer.observe(currentRef)
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef)
      }
    }
  }, [isClosed])

  // Don't render if closed
  if (isClosed) return null

  const carouselData = [
    {
      title: "Refer and Earn",
      description: "Refer a friend and earn a percentage of their trading fees.",
      image: "/banner/refer.png",
      link: "/portfolio",
      buttonText: "View Portfolio",
    },
    {
      title: "Start Trading",
      description: "Begin your trading journey with our easy-to-use platform.",
      image: "/banner/trading.png",
      link: "/spot",
      buttonText: "Start Trading",
    },
    {
      title: "Secure Wallet",
      description: "Keep your assets safe with our secure wallet system.",
      image: "/banner/secure.png",
      link: "/portfolio",
      buttonText: "Manage Wallet",
    },
    {
      title: "24/7 Support",
      description: "Need help? Our support team is available 24/7.",
      image: "/banner/support.png",
      link: "https://discord.gg/gwei-exchange",
      buttonText: "Get Support",
      external: true,
    },
    {
      title: "Fast Withdrawals",
      description: "Enjoy fast and reliable withdrawals anytime.",
      image: "/banner/withdraw.png",
      link: "/portfolio",
      buttonText: "Withdraw Now",
    },
  ]

  return (
    <div ref={bannerRef} className="rounded-lg relative">
      {/* Close Button - Temporary close (not saved) */}
      <button
        onClick={() => setIsClosed(true)}
        className="absolute top-1 right-1 sm:top-2 sm:right-2 z-50 rounded-full bg-black/50 p-1 sm:p-2 text-white hover:bg-black/70 transition-all hover:scale-110 active:scale-90"
        aria-label="Close banner"
      >
        <X className="h-2.5 w-2.5 sm:h-4 sm:w-4" />
      </button>

      <Carousel opts={{ loop: true }} plugins={[plugin.current]}>
        <CarouselContent>
          {carouselData.map((item, index) => (
            <CarouselItem key={index}>
              <div>
                <div className="border-0 p-0">
                  <CardContent className="relative aspect-[5/1] sm:aspect-[8/1] flex items-center justify-center overflow-hidden rounded-lg bg-card2 p-0">
                    <Image
                      src={item.image}
                      alt={item.title}
                      fill={true}
                      style={{ objectFit: "cover", objectPosition: "center" }}
                      className="opacity-50 p-0"
                      priority={index === 0}
                    />
                    <div className="absolute inset-0 z-0 bg-black/40" />
                    <div className="relative z-10 flex flex-col items-center justify-center text-center text-white px-4 h-full">
                      <h1 className="text-xs font-bold sm:text-base md:text-lg lg:text-xl">
                        {item.title}
                      </h1>
                      <p className="mt-0.5 text-[10px] sm:text-xs md:text-sm text-white/80 line-clamp-1 sm:line-clamp-none">
                        {item.description}
                      </p>
                      {/* Button only on desktop */}
                      {item.external ? (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hidden sm:block"
                        >
                          <Button size="sm" className="mt-2 rounded bg-white h-7 px-3 text-xs text-black hover:bg-gray-200">
                            {item.buttonText}
                          </Button>
                        </a>
                      ) : (
                        <Link href={item.link} className="hidden sm:block">
                          <Button size="sm" className="mt-2 rounded bg-white h-7 px-3 text-xs text-black hover:bg-gray-200">
                            {item.buttonText}
                          </Button>
                        </Link>
                      )}
                    </div>
                  </CardContent>
                </div>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </div>
  )
}

export default CarouselBanner
