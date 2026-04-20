"use client"

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from "react"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerTrigger,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Form, FormField, FormItem, FormControl, FormMessage
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/providers/auth-provider"
import { useTurnkey } from "@turnkey/react-wallet-kit"
import { useStore } from "@/stores/storeProvider"
import { getSavedAccounts, removeSavedAccount, SavedAccount } from "@/lib/saved-accounts"
import { Email } from "@/types/turnkey"
import { toast } from "sonner"
import { observer } from "mobx-react-lite"
import * as z from "zod"
import { FaTimes } from "react-icons/fa"
import { LogIn } from "lucide-react"
import { LoadingButton } from "@/components/ui/button.loader"
import useMediaQuery from "@/hooks/useMediaQuery"
import AppleAuth from "./AppleAuth"
import GoogleAuth from "./GoogleAuth"
import FacebookAuth from "./FacebookAuth"
import DiscordAuth from "./DiscordAuth"
import Legal from "./Legal"

const formSchema = z.object({
  identifier: z.string().min(1, "Email or username is required"),
})

export interface AuthDialogProps {
  trigger?: ReactNode
}

const AuthDialogContent = observer(({ trigger }: AuthDialogProps) => {
  const { userStore } = useStore()
  // ✅ v5.x: Get user and httpClient from useTurnkey()
  const { user: turnkeyUser, httpClient } = useTurnkey()
  const { initEmailLogin, state, loginWithPasskey, loginWithUsername } = useAuth()
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([])
  const [showEmailForm, setShowEmailForm] = useState(false) // default false biar daftar muncul dulu
  const [loadingAction, setLoadingAction] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const router = useRouter()
  const user = userStore.isConnected ? userStore.user : undefined
  const isMobile = useMediaQuery("(max-width: 640px)")

  const {
    Wrapper,
    WrapperTrigger,
    WrapperContent,
    WrapperHeader,
    WrapperFooter,
    WrapperTitle,
  } = useMemo(() => ({
    Wrapper: isMobile ? Drawer : Dialog,
    WrapperTrigger: isMobile ? DrawerTrigger : DialogTrigger,
    WrapperContent: isMobile ? DrawerContent : DialogContent,
    WrapperHeader: isMobile ? DrawerHeader : DialogHeader,
    WrapperFooter: isMobile ? DrawerFooter : DialogFooter,
    WrapperTitle: isMobile ? DrawerTitle : DialogTitle,
  }), [isMobile])

  useEffect(() => {
    setSavedAccounts(getSavedAccounts())
  }, [])

  useEffect(() => {
    const error = searchParams.get("error")
    if (error) toast.error(error)
  }, [searchParams])

  // Note: Removed auto-redirect to /market on session restore
  // This was causing unwanted redirects when refreshing other pages
  // Redirect to /market only happens after explicit login (in auth-provider.tsx)

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { identifier: "" },
  })

  const handlePasskeyLogin = useCallback(async (email: Email) => {
    setLoadingAction("passkey")
    if (!httpClient) {
      setLoadingAction(null)
      return
    }

    try {
      await loginWithPasskey(email)
      setSavedAccounts(getSavedAccounts())
      setShowEmailForm(false) // setelah login berhasil, sembunyikan form
    } finally {
      setLoadingAction(null)
    }
  }, [httpClient, loginWithPasskey])

  const handleEmailLogin = useCallback(async (email: Email) => {
    setLoadingAction("email")
    await initEmailLogin(email)
    setLoadingAction(null)
  }, [initEmailLogin])

  const handleAccountSelect = useCallback(async (account: SavedAccount) => {
    const isGweiUsername = account.email.endsWith("@gwei.exchange")
  
    setLoadingAction("account-select")
  
    try {
      if (isGweiUsername && account.username) {
        await loginWithUsername(account.username)
      } else {
        await handlePasskeyLogin(account.email)
      }
  
      setSavedAccounts(getSavedAccounts())
      setShowEmailForm(false)
    } finally {
      setLoadingAction(null)
    }
  }, [handlePasskeyLogin, loginWithUsername])
  

  const handleRemoveAccount = useCallback((email: Email, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm(`Remove ${email}?`)) {
      removeSavedAccount(email)
      setSavedAccounts(prev => prev.filter(acc => acc.email !== email))
    }
  }, [])

  const isEmail = (value: string): value is Email => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  }

  const onSubmit = useCallback(async (values: z.infer<typeof formSchema>) => {
    const { identifier } = values
    if (state.loading) return

    if (isEmail(identifier)) {
      if (httpClient) {
        await handlePasskeyLogin(identifier as Email)
      } else {
        await handleEmailLogin(identifier as Email)
      }
    } else {
      // Username login
      setLoadingAction("username")
      try {
        await loginWithUsername(identifier)
        setSavedAccounts(getSavedAccounts())
        setShowEmailForm(false)
      } finally {
        setLoadingAction(null)
      }
    }
  }, [state.loading, httpClient, handlePasskeyLogin, handleEmailLogin, loginWithUsername])

  return (
    <div>
      {!user && (
        <Wrapper>
          <WrapperTrigger asChild>
            {trigger ?? (
              <Button variant="secondary" className="gap-2 px-4 py-2 hover:scale-105 transition-transform bg-card2">
                <LogIn className="h-4 w-4" />
                <span className="hidden md:block">Login</span>
              </Button>
            )}
          </WrapperTrigger>
          <WrapperContent className="sm:max-w-[425px]">
            <WrapperHeader className="space-y-4 text-center">
              <div className="text-2xl text-white">GweiExchange</div>
              <WrapperTitle className="text-xl font-medium">Log in or sign up</WrapperTitle>
            </WrapperHeader>
            <CardContent className="space-y-6 relative">
              {/* Loading overlay for better UX */}
              {state.loading && (
                <div className="absolute inset-0 bg-black/10 backdrop-blur-[1px] flex items-center justify-center z-10 rounded-md">
                  <div className="bg-card/90 backdrop-blur-sm rounded-lg p-4 flex flex-col items-center space-y-2">
                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-gray-300 border-t-white"></div>
                    <div className="text-xs text-muted-foreground">
                      {loadingAction === "passkey" && "Authenticating..."}
                      {loadingAction === "email" && "Sending email..."}
                      {loadingAction === "username" && "Signing in..."}
                      {loadingAction === "account-select" && "Signing in..."}
                      {!loadingAction && "Processing..."}
                    </div>
                  </div>
                </div>
              )}

              {savedAccounts.length > 0 && (
                <div className="space-y-1 md:space-y-3">
                  <div className="text-sm text-muted-foreground">Saved Accounts</div>
                  {savedAccounts.map((account) => (
                    <LoadingButton
                      key={account.email}
                      variant="outline"
                      className="w-full justify-start gap-4 relative h-auto p-1 md:p-3"
                      onClick={() => handleAccountSelect(account)}
                      loading={loadingAction === "account-select"}
                      disabled={loadingAction === "account-select"}
                    >
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={account.avatar} />
                        <AvatarFallback>{account.email[0].toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="text-left flex-1">
                        <div className="font-medium">
                          {account.username || account.email.split("@")[0]}
                        </div>
                        <div className="text-xs text-muted-foreground">{account.email}</div>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="ml-auto h-5 w-5 hover:text-destructive"
                        onClick={(e) => handleRemoveAccount(account.email, e)}
                        disabled={loadingAction === "account-select"}
                      >
                        <FaTimes className="h-3 w-3" />
                      </Button>
                    </LoadingButton>
                  ))}

                  {!showEmailForm && (
                    <Button
                      variant="ghost"
                      className="w-full text-sm text-muted-foreground hover:text-primary"
                      onClick={() => setShowEmailForm(true)}
                      disabled={state.loading}
                    >
                      Use another email
                    </Button>
                  )}
                </div>
              )}

              {/* Form email login muncul jika showEmailForm true */}
              {(savedAccounts.length === 0 || showEmailForm) && (
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="identifier"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              type="text"
                              placeholder="Enter your email or username"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <LoadingButton
                      type="submit"
                      className="w-full font-semibold"
                      disabled={!form.formState.isValid}
                      loading={state.loading && (loadingAction === "passkey" || loadingAction === "username")}
                    >
                      Continue with Passkey
                    </LoadingButton>

                    <LoadingButton
                      type="button"
                      variant="outline"
                      className="w-full font-semibold"
                      disabled={!form.formState.isValid}
                      onClick={() => handleEmailLogin(form.getValues().identifier as Email)}
                      loading={state.loading && loadingAction === "email"}
                    >
                      Continue with Email
                    </LoadingButton>
                  </form>
                </Form>
              )}

             

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <Separator className="w-full" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">Or</span>
                </div>
              </div>

              <div className={`space-y-2 ${state.loading ? 'opacity-50 pointer-events-none' : ''}`}>
                <GoogleAuth />
                <AppleAuth />
                <FacebookAuth />
                <DiscordAuth />
              </div>
              <Legal />

            </CardContent>
            <WrapperFooter />
          </WrapperContent>
        </Wrapper>
      )}
    </div>
  )
})

export default function AuthDialog({ trigger }: AuthDialogProps) {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AuthDialogContent trigger={trigger} />
    </Suspense>
  )
}
