"use client"

import { useState, useCallback } from "react"
import { useTurnkey } from "@turnkey/react-wallet-kit"
import {
  SiGoogle,
  SiApple,
  SiFacebook,
  SiDiscord,
} from "@icons-pack/react-simple-icons"
import { Loader2, Check, Plus } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

// Safari detection for OAuth popup handling
const isSafari =
  typeof navigator !== "undefined" &&
  /^((?!chrome|android).)*safari/i.test(navigator.userAgent)

// Provider configuration with brand colors
const PROVIDERS = [
  {
    name: "google" as const,
    label: "Google",
    icon: SiGoogle,
    brandColor: "from-red-500/20 to-orange-500/20",
    borderActive: "border-red-500/40",
    iconColor: "text-white",
    dotColor: "bg-red-500",
    providerNameMatch: "google",
  },
  {
    name: "apple" as const,
    label: "Apple",
    icon: SiApple,
    brandColor: "from-white/10 to-gray-400/10",
    borderActive: "border-white/40",
    iconColor: "text-white",
    dotColor: "bg-white",
    providerNameMatch: "apple",
  },
  {
    name: "facebook" as const,
    label: "Facebook",
    icon: SiFacebook,
    brandColor: "from-blue-600/20 to-blue-400/20",
    borderActive: "border-blue-500/40",
    iconColor: "text-blue-400",
    dotColor: "bg-blue-500",
    providerNameMatch: "facebook",
  },
  {
    name: "discord" as const,
    label: "Discord",
    icon: SiDiscord,
    brandColor: "from-indigo-600/20 to-violet-500/20",
    borderActive: "border-indigo-500/40",
    iconColor: "text-indigo-400",
    dotColor: "bg-indigo-500",
    providerNameMatch: "discord",
  },
] as const

type ProviderName = (typeof PROVIDERS)[number]["name"]

export function ConnectedAccounts() {
  const {
    user,
    clientState,
    handleAddOauthProvider,
    handleRemoveOauthProvider,
  } = useTurnkey()

  const [loadingProvider, setLoadingProvider] = useState<ProviderName | null>(
    null
  )
  const [unlinkingProvider, setUnlinkingProvider] = useState<string | null>(null)

  const getLinkedProvider = useCallback(
    (providerNameMatch: string) => {
      if (!user?.oauthProviders) return null
      return user.oauthProviders.find((p: any) =>
        p.providerName?.toLowerCase().includes(providerNameMatch)
      )
    },
    [user?.oauthProviders]
  )

  const handleLink = useCallback(
    async (providerName: ProviderName) => {
      if (!clientState) {
        toast.error("Client not ready. Please try again.")
        return
      }
      setLoadingProvider(providerName)
      try {
        await handleAddOauthProvider({
          providerName: providerName as any,
          openInPage: isSafari,
          successPageDuration: 0,
        })
        toast.success(
          `${providerName.charAt(0).toUpperCase() + providerName.slice(1)} linked successfully`
        )
      } catch (error: any) {
        const msg = error?.message || ""
        if (msg === "Authentication window was closed.") return
        if (msg.includes("already exists")) {
          toast.error("This account is already linked to another user.")
        } else {
          toast.error(msg || `Failed to link ${providerName}`)
        }
      } finally {
        setLoadingProvider(null)
      }
    },
    [clientState, handleAddOauthProvider]
  )

  const handleUnlink = useCallback(
    async (providerId: string, providerLabel: string) => {
      const totalAuthMethods =
        (user?.oauthProviders?.length || 0) +
        (user?.authenticators?.length || 0)

      if (totalAuthMethods <= 1) {
        toast.error(
          "Cannot unlink your last authentication method. Add another method first."
        )
        return
      }

      setUnlinkingProvider(providerId)
      try {
        await handleRemoveOauthProvider({
          providerId,
          successPageDuration: 0,
        })
        toast.success(`${providerLabel} unlinked successfully`)
      } catch (error: any) {
        toast.error(error?.message || `Failed to unlink ${providerLabel}`)
      } finally {
        setUnlinkingProvider(null)
      }
    },
    [user, handleRemoveOauthProvider]
  )

  if (!clientState) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-[72px] rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {PROVIDERS.map((provider) => {
        const linked = getLinkedProvider(provider.providerNameMatch)
        const isLinking = loadingProvider === provider.name
        const isUnlinking = unlinkingProvider === linked?.providerId
        const Icon = provider.icon
        const isConnected = !!linked

        return (
          <button
            key={provider.name}
            onClick={() => {
              if (isConnected) {
                handleUnlink(linked!.providerId, provider.label)
              } else {
                handleLink(provider.name)
              }
            }}
            disabled={isLinking || isUnlinking || (loadingProvider !== null && loadingProvider !== provider.name)}
            className={cn(
              "group relative flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 transition-all duration-200",
              "hover:scale-[1.02] active:scale-[0.98]",
              "disabled:pointer-events-none disabled:opacity-50",
              isConnected
                ? `border-border/80 bg-gradient-to-br ${provider.brandColor}`
                : "border-border/40 bg-card3 hover:border-border/60 hover:bg-card3/80"
            )}
          >
            {/* Status indicator */}
            {isConnected && (
              <div className="absolute right-2 top-2">
                <div className={cn("h-2 w-2 rounded-full", provider.dotColor)} />
              </div>
            )}

            {/* Icon */}
            <div
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                isConnected ? "bg-white/10" : "bg-white/5"
              )}
            >
              {isLinking || isUnlinking ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                <Icon className={cn("h-4 w-4", provider.iconColor)} />
              )}
            </div>

            {/* Label */}
            <span className="text-xs font-medium">{provider.label}</span>

            {/* Status text */}
            <span
              className={cn(
                "flex items-center gap-1 text-[10px]",
                isConnected ? "text-emerald-400" : "text-muted-foreground"
              )}
            >
              {isLinking ? (
                "Linking..."
              ) : isUnlinking ? (
                "Unlinking..."
              ) : isConnected ? (
                <>
                  <Check className="h-2.5 w-2.5" />
                  Connected
                </>
              ) : (
                <>
                  <Plus className="h-2.5 w-2.5" />
                  Connect
                </>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
