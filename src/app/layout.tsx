import "@/styles/globals.css"

import type { Metadata, Viewport } from "next"
import { IBM_Plex_Sans, Inter } from "next/font/google"
import localFont from "next/font/local"
import { Providers } from "@/providers"
import { StoreProvider } from "@/stores/storeProvider"
import { QueryProvider } from "@/providers/query-provider"
import { WebSocketProvider } from "@/providers/websocket-provider"

import { siteConfig } from "@/config/site"
import { cn } from "@/lib/utils"
import { NotificationProvider } from "@/components/notification/useNotification"
import PWAInstallPopup from "@/components/pwa/PWAInstallPopup"
import PWAManager from "@/components/pwa/PWAManager"

import LoadingBar from "./loading-bar"
import { Toaster } from "@/components/ui/sonner"
import AppLoader from "@/components/AppLoader"

const inter = Inter({ subsets: ["latin"] })

const ibmPlex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm",
})

const din = localFont({
  src: [
    {
      path: "./fonts/DIN.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/DIN-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-din",
  display: "swap",
})

interface RootLayoutProps {
  children: React.ReactNode
}

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url.base),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  authors: [
    {
      name: siteConfig.author,
      url: siteConfig.url.author,
    },
  ],
  creator: siteConfig.author,
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteConfig.url.base,
    title: siteConfig.name,
    description: siteConfig.description,
    siteName: siteConfig.name,
    images: [
      {
        url: siteConfig.ogImage,
        width: 1200,
        height: 630,
        alt: siteConfig.name,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
    images: [siteConfig.ogImage],
    creator: "@_rdev7",
  },
  icons: {
    icon: "/favicon.svg",
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "white" },
    { media: "(prefers-color-scheme: dark)", color: "black" },
  ],
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* PWA Manifest */}
        <link rel="manifest" href="/manifest.json" />

        {/* Theme Color */}
        <meta name="theme-color" content="#ffab00" />
        <meta name="msapplication-TileColor" content="#ffab00" />

        {/* Apple Touch Icons */}
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/icons/icon-152x152.png" />
        <link rel="apple-touch-icon" sizes="144x144" href="/icons/icon-144x144.png" />
        <link rel="apple-touch-icon" sizes="120x120" href="/icons/icon-120x120.png" />

        {/* iOS Specific Meta Tags */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Gwei Exchange" />

        {/* Splash Screens for iOS */}
        <link rel="apple-touch-startup-image" href="/splash/apple-splash-2048-2732.jpg" media="(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/apple-splash-1668-2388.jpg" media="(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/apple-splash-1536-2048.jpg" media="(device-width: 768px) and (device-height: 1024px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/apple-splash-1242-2688.jpg" media="(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/apple-splash-1125-2436.jpg" media="(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/apple-splash-828-1792.jpg" media="(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/apple-splash-750-1334.jpg" media="(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" />

        {/* Android Chrome */}
        <meta name="mobile-web-app-capable" content="yes" />

        {/* Microsoft Tiles */}
        <meta name="msapplication-config" content="/browserconfig.xml" />
      </head>
      <body
        className={cn("min-h-screen  text-sm antialiased", inter.className)}
      >
        <LoadingBar />
        <AppLoader />

        <QueryProvider>
          <Providers>
            <StoreProvider>
              <WebSocketProvider>
                <NotificationProvider>
                  {children}
                </NotificationProvider>
                <Toaster />
                <PWAManager />
                <PWAInstallPopup />
              </WebSocketProvider>
            </StoreProvider>
          </Providers>
        </QueryProvider>
      </body>
    </html>
  )
}
