"use client"

import { useEffect, useState } from "react"
import Image from "next/image"

const PWAInstallPopup = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)
  const [showInstallPopup, setShowInstallPopup] = useState(false)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    // Check if user has dismissed or installed
    const hidePopupUntil = localStorage.getItem("pwa-hide-popup-until")
    if (hidePopupUntil && new Date(hidePopupUntil) > new Date()) {
      console.log('[PWA Install] Banner hidden until:', hidePopupUntil)
      return
    }

    if (localStorage.getItem("pwa-installed")) {
      console.log('[PWA Install] Already installed')
      return
    }

    const handleBeforeInstallPrompt = (e: any) => {
      console.log('[PWA Install] beforeinstallprompt event fired!')
      e.preventDefault()
      setDeferredPrompt(e)

      // Show popup after a short delay for better UX
      setTimeout(() => {
        console.log('[PWA Install] Showing banner...')
        setShowInstallPopup(true)
        // Trigger animation
        setTimeout(() => setIsVisible(true), 10)
      }, 2000)
    }

    console.log('[PWA Install] Setting up event listeners...')
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)

    // Check if already installed
    window.addEventListener("appinstalled", () => {
      console.log('[PWA Install] App installed event fired')
      localStorage.setItem("pwa-installed", "true")
      setShowInstallPopup(false)
    })

    // DEVELOPMENT ONLY: Force show banner after 3 seconds for testing
    // Remove this in production or add proper env check
    if (process.env.NODE_ENV === 'development') {
      const devTimer = setTimeout(() => {
        console.log('[PWA Install] DEV MODE - Force showing banner for testing')
        setDeferredPrompt({ prompt: () => console.log('Dev mode: no real install'), userChoice: Promise.resolve({ outcome: 'dismissed' }) })
        setShowInstallPopup(true)
        setTimeout(() => setIsVisible(true), 10)
      }, 5000)

      return () => {
        clearTimeout(devTimer)
        window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      }
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    }
  }, [])

  const handleInstallClick = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      deferredPrompt.userChoice.then((choiceResult: any) => {
        if (choiceResult.outcome === "accepted") {
          console.log("User accepted the install prompt")
          localStorage.setItem("pwa-installed", "true")
        } else {
          console.log("User dismissed the install prompt")
          // Hide for 3 days if dismissed
          const threeDaysLater = new Date()
          threeDaysLater.setDate(threeDaysLater.getDate() + 3)
          localStorage.setItem("pwa-hide-popup-until", threeDaysLater.toISOString())
        }
        setIsVisible(false)
        setTimeout(() => {
          setDeferredPrompt(null)
          setShowInstallPopup(false)
        }, 300)
      })
    }
  }

  const handleClosePopup = () => {
    setIsVisible(false)
    setTimeout(() => {
      setShowInstallPopup(false)
    }, 300)
  }

  const handleNotNow = () => {
    // Hide for 7 days
    const oneWeekLater = new Date()
    oneWeekLater.setDate(oneWeekLater.getDate() + 7)
    localStorage.setItem("pwa-hide-popup-until", oneWeekLater.toISOString())

    setIsVisible(false)
    setTimeout(() => {
      setShowInstallPopup(false)
    }, 300)
  }

  if (!showInstallPopup) {
    return null
  }

  return (
    <>
      {/* Backdrop with blur */}
      <div
        className={`fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={handleClosePopup}
      />

      {/* Install Banner */}
      <div
        className={`fixed inset-x-0 bottom-0 z-[101] mx-auto max-w-md px-4 pb-4 transition-all duration-300 sm:bottom-6 sm:px-0 ${
          isVisible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
        }`}
      >
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 shadow-2xl ring-1 ring-yellow-500/20">
          {/* Animated background gradient */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-yellow-500/5 via-transparent to-yellow-600/5" />

          {/* Glow effect */}
          <div className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full bg-yellow-500/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-48 w-48 rounded-full bg-yellow-600/10 blur-3xl" />

          {/* Close button */}
          <button
            onClick={handleClosePopup}
            className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white"
            aria-label="Close"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="relative p-6">
            {/* Header with icon */}
            <div className="mb-4 flex items-center space-x-4">
              <div className="relative flex-shrink-0">
                <div className="h-16 w-16 overflow-hidden rounded-2xl bg-gradient-to-br from-yellow-500 to-yellow-600 p-0.5 shadow-lg">
                  <div className="flex h-full w-full items-center justify-center rounded-2xl bg-gray-900">
                    <Image
                      src="/icons/logo-square.png"
                      alt="Gwei Exchange"
                      width={56}
                      height={56}
                      className="rounded-xl"
                    />
                  </div>
                </div>
                {/* Install indicator */}
                <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-yellow-500 to-yellow-600 ring-2 ring-gray-900">
                  <svg className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m0 0l-4-4m4 4l4-4" />
                  </svg>
                </div>
              </div>

              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">
                  Install Gwei Exchange
                </h3>
                <p className="text-sm text-gray-400">
                  Get the app experience
                </p>
              </div>
            </div>

            {/* Features list */}
            <div className="mb-6 space-y-2.5">
              <FeatureItem
                icon={
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                }
                text="Lightning-fast loading & offline support"
              />
              <FeatureItem
                icon={
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                }
                text="Real-time price alerts & notifications"
              />
              <FeatureItem
                icon={
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                }
                text="Works on your home screen like a native app"
              />
            </div>

            {/* Action buttons */}
            <div className="space-y-2">
              <button
                onClick={handleInstallClick}
                className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-yellow-500 to-yellow-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-yellow-500/30 transition-all hover:shadow-xl hover:shadow-yellow-500/40 active:scale-95"
              >
                <span className="relative z-10 flex items-center justify-center space-x-2">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <span>Install Now</span>
                </span>
                {/* Shine effect */}
                <div className="absolute inset-0 -translate-x-full transform bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
              </button>

              <button
                onClick={handleNotNow}
                className="w-full rounded-xl border border-gray-700 px-6 py-3 font-medium text-gray-300 transition-all hover:border-gray-600 hover:bg-gray-800/50 active:scale-95"
              >
                Not Now
              </button>
            </div>

            {/* Small print */}
            <p className="mt-4 text-center text-xs text-gray-500">
              Free • No account needed • Works offline
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

// Feature item component
const FeatureItem = ({ icon, text }: { icon: React.ReactNode; text: string }) => (
  <div className="flex items-center space-x-3">
    <div className="flex-shrink-0 rounded-lg bg-yellow-500/10 p-2 text-yellow-500">
      {icon}
    </div>
    <p className="text-sm text-gray-300">{text}</p>
  </div>
)

export default PWAInstallPopup
