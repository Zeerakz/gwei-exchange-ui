"use client"

import { ReactNode } from "react"
import { observer } from "mobx-react-lite"
import { useStore } from "@/stores/storeProvider"
import { EmptyState } from "./EmptyState"
import AuthDialog from "./AuthDialog"
import { Button } from "./ui/button"
import { LogIn } from "lucide-react"
import { cn } from "@/lib/utils"

interface LoginRequiredProps {
  className?: string
  children: ReactNode
  title?: string
  description?: string
}

/*
 * This component wraps any content that should only be visible to authenticated users.
 * If the user is not connected, it renders a pleasant placeholder with a title,
 * description and a login/connect button (reusing the existing <AuthDialog /> component).
 */
const LoginRequired = observer(
  ({
    children,
    className,
    title = "Sign in to continue",
    description = "Please log in or create an account to access this page.",
  }: LoginRequiredProps) => {
    const { userStore } = useStore()

    // Use userStore directly for authentication check
    if (!userStore.isLoggedIn) {
      return (
        <div className={cn("flex w-full items-center justify-center px-4", className)}>
          <div className="flex max-w-md flex-col items-center text-center">
            <EmptyState
              title={title}
              description={description}
              icon="Wallet"
            />
            {/* Login button */}
            <AuthDialog trigger={<Button variant="default"> <LogIn className="h-4 w-4 me-2" /> Login or Sign Up</Button>} />
          </div>
        </div>
      )
    }

    // Render protected content when authenticated
    return <div className={cn(className)}>{children}</div>
  }
)

export default LoginRequired
