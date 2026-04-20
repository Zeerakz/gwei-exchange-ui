"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { observer } from "mobx-react-lite"
import { useWallets } from "@/providers/wallet-provider"
import { useTurnkey } from "@turnkey/react-wallet-kit"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  LogOutIcon,
  PlusCircleIcon,
  SettingsIcon,
} from "lucide-react"
import Jazzicon, { jsNumberForAddress } from "react-jazzicon"

import { truncateAddress } from "@/lib/utils"
import { useStore } from "@/stores/storeProvider"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { Skeleton } from "./ui/skeleton"
import { FiPieChart } from "react-icons/fi"

function AccountAvatar({ address }: { address: string | undefined }) {
  return (
    <Avatar className="h-5 w-5 md:h-5 md:w-5">
      {address ? (
        <Jazzicon
          svgStyles={{
            filter: "blur(4px)",
          }}
          diameter={32}
          seed={jsNumberForAddress(
            address ?? "0x1111111111111111111111111111111111111111"
          )}
        />
      ) : (
        <AvatarFallback className="bg-transparent text-base font-semibold"></AvatarFallback>
      )}
    </Avatar>
  )
}

export default observer(function Account() {
  const router = useRouter()
  const { userStore } = useStore()
  const { state, newWallet, newWalletAccount, selectWallet, selectAccount } =
    useWallets()
  const { selectedWallet, selectedAccount, wallets } = state

  // ✅ v5.x: Get logout directly from wallet-kit like demo project
  const { logout: walletKitLogout } = useTurnkey()

  const [isOpen, setIsOpen] = useState(false)
  const [isNewWalletMode, setIsNewWalletMode] = useState(false)
  const [newWalletName, setNewWalletName] = useState("")

  const handleNewWallet = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    setIsNewWalletMode(true)
  }

  const handleNewAccount = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    newWalletAccount()
  }

  const handleCreateWallet = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      newWallet(newWalletName)
      setIsNewWalletMode(false)
      setNewWalletName("")
    },
    [newWalletName, newWallet]
  )

  const handleLogout = () => {
    // ✅ v5.x: Use wallet-kit logout directly like demo project
    walletKitLogout()
    userStore.logout()
    router.push('/home')
  }

  useEffect(() => {
    setTimeout(() => {
      setIsNewWalletMode(false)
    }, 100)
  }, [isOpen])

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger className="dark" asChild>
        <Button
          variant="outline"
          className="h-full w-min justify-between gap-2 bg-card2 text-foreground"
        >
          <div className="flex items-center ">
            <AccountAvatar address={selectedAccount?.address} />
            {!state.loading && selectedWallet?.walletName && selectedAccount?.address ? (
              <div className="hidden text-left md:inline">
                {/* <div className="text-sm font-semibold ">
                  {selectedWallet?.walletName}
                </div> */}
                {/* <div className="text-xs font-semibold text-muted-foreground">
                  {selectedAccount?.address
                    ? truncateAddress(selectedAccount?.address)
                    : ""}
                </div> */}
              </div>
            ) : (
              <div className="flex flex-row ">
                <Skeleton className="h-5 w-5 rounded-full md:h-8 md:w-8" />
                {/* <Skeleton className="h-3 w-8 rounded-[3px]" />
                <Skeleton className="h-3 w-8 rounded-[3px]" /> */}
              </div>
            )}
          </div>
          {isOpen ? (
            <ChevronUpIcon className="hidden h-4 w-4 text-muted-foreground sm:block" />
          ) : (
            <ChevronDownIcon className="hidden h-4 w-4 text-muted-foreground sm:block" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className=" w-80 bg-card2 text-foreground"
      >
        <DropdownMenuLabel className="dark flex w-full items-center gap-2">
          <AccountAvatar address={selectedAccount?.address} />
          <div className="flex flex-col">
            <span className=" font-semibold">{userStore.user?.username}</span>
            <span className="text-xs text-muted-foreground">
              {userStore.user?.email || ""}
            </span>
          </div>
        </DropdownMenuLabel>

        {/* <DropdownMenuSeparator /> */}
        {/* <DropdownMenuLabel className="">
          <span>Wallets</span>
        </DropdownMenuLabel>
        {wallets.map((wallet) => (
          <DropdownMenuCheckboxItem
            key={wallet.walletId}
            checked={selectedWallet?.walletId === wallet.walletId}
            onCheckedChange={() => selectWallet(wallet)}
            onKeyDown={(e) => e.stopPropagation()} // Prevent dropdown menu from handling key events
            className="flex items-center py-2"
          >
            {wallet.walletName}
          </DropdownMenuCheckboxItem>
        ))} */}

        {/* {isNewWalletMode ? (
          <div className="space-y-2 px-2 py-1.5">
            <input
              autoFocus
              type="text"
              placeholder="Enter wallet name"
              value={newWalletName}
              onChange={(e) => setNewWalletName(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()} // Prevent dropdown menu from handling key events
              className="w-full bg-transparent px-0 py-1 text-sm text-foreground placeholder-muted-foreground focus:outline-none"
            />
            <Button
              disabled={!newWalletName}
              onClick={handleCreateWallet}
              variant="outline"
              className="w-full text-sm"
            >
              Create
            </Button>
          </div>
        ) : (
          <DropdownMenuItem onSelect={handleNewWallet}>
            <PlusCircleIcon className="mr-2 h-4 w-4" />
            <span>New Wallet</span>
          </DropdownMenuItem>
        )} */}

        <DropdownMenuSeparator />
        <DropdownMenuLabel className="flex items-center gap-2">
          <span>Accounts</span>
        </DropdownMenuLabel>

        {!state.loading && selectedWallet?.accounts ? (
          selectedWallet.accounts.map((account) => (
            <DropdownMenuCheckboxItem
              key={account.address}
              checked={selectedAccount?.address === account.address}
              onCheckedChange={() => selectAccount(account)}
              className="flex items-center py-2"
            >
              {account.address ? truncateAddress(account.address) : ""}
            </DropdownMenuCheckboxItem>
          ))
        ) : (
          <div className="px-2 py-2">
            <Skeleton className="h-6 w-32 rounded" />
          </div>
        )}

        <DropdownMenuItem onSelect={handleNewAccount}>
          <PlusCircleIcon className="mr-2 h-4 w-4" />
          <span>New Account</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/portfolio")}>
          <FiPieChart className="mr-2 h-4 w-4" />
          <span>Portfolio</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/settings")}>
          <SettingsIcon className="mr-2 h-4 w-4" />
          <span>Settings</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleLogout}>
          <LogOutIcon className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
})
