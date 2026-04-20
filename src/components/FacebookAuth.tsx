"use client"

import { useEffect, useState } from "react"
import { SiFacebook } from "@icons-pack/react-simple-icons"
import { useTurnkey } from "@turnkey/react-wallet-kit"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "./ui/button"
import { Skeleton } from "./ui/skeleton"

// Safari blocks window.open() called from async context (after any await).
// Detected once at module evaluation — stable across re-renders.
const isSafari =
  typeof navigator !== "undefined" &&
  /^((?!chrome|android).)*safari/i.test(navigator.userAgent)

const FacebookAuth = () => {
  const { handleFacebookOauth, clientState } = useTurnkey()
  const [ready, setReady] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    setReady(!!clientState)
  }, [clientState])

  const onClick = async () => {
    setIsLoading(true)
    try {
      // Safari: popup blocked after async await → fall back to full-page redirect.
      // All other browsers (Chrome, Firefox, Edge): open popup, no page redirect.
      await handleFacebookOauth({ openInPage: isSafari })
    } catch (error: any) {
      const msg: string = error?.message || ""
      // "Authentication window was closed." means the user closed the popup
      // without completing auth — this is expected, not a real error.
      if (msg !== "Authentication window was closed.") {
        toast.error(msg || "Facebook login failed")
      }
    } finally {
      setIsLoading(false)
    }
  }

  if (!ready) return <Skeleton className="h-10 w-full" />

  return (
    <div className="flex w-full justify-center">
      <Button
        variant="outline"
        className="flex w-full items-center justify-between"
        onClick={onClick}
        disabled={isLoading}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <SiFacebook className="h-4 w-4 text-blue-600" />
        )}
        <span className="grow text-center font-normal">
          {isLoading ? "Opening Facebook…" : "Continue with Facebook"}
        </span>
        {/* spacer to keep icon + label balanced */}
        <span className="h-4 w-4" aria-hidden />
      </Button>
    </div>
  )
}

export default FacebookAuth
