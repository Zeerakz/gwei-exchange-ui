"use client"

import { useEffect, useState } from "react"
import { useWallets } from "@/providers/wallet-provider"
import { CopyIcon, Download, HandCoins, Upload } from "lucide-react"
import { toast } from "sonner"
import { formatEther } from "viem"
import { observer } from "mobx-react-lite"
import { networks } from "@/config/network"
import networkStore from "@/stores/networkStore"

import { truncateAddress } from "@/lib/utils"
import { fundWallet } from "@/lib/web3"
import { useTokenPrice } from "@/hooks/use-token-price"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

import AddLiquidityDialog from "./AddLiquidityDialog"
import ExportWalletDialog from "./ExportWallet"
import ImportWalletDialog from "./ImportWallet"
import TransferDialog from "./TransferDialog"
import { Skeleton } from "@/components/ui/skeleton"

const WalletCard = observer(() => {
  const { ethPrice } = useTokenPrice()
  const { state } = useWallets()
  const { selectedWallet, selectedAccount } = state
  const [usdAmount, setUsdAmount] = useState<number | undefined>(undefined)

  // Get current network from store
  const networkConfig = networks[networkStore.currentNetwork]

  const handleFundWallet = async () => {
    if (!selectedAccount?.address) return
    await fundWallet(selectedAccount?.address)
  }

  const handleCopyAddress = () => {
    if (selectedAccount?.address) {
      navigator.clipboard.writeText(selectedAccount.address)
      toast.success("Address copied to clipboard")
    }
  }

  useEffect(() => {
    if (ethPrice && selectedAccount?.balance !== undefined) {
      const balanceInEther = formatEther(selectedAccount?.balance)
      setUsdAmount(Number(balanceInEther) * ethPrice)
    }
  }, [ethPrice, selectedAccount?.balance])

  return (
    <Card className="col-span-12 ">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className=" font-medium">
          {selectedWallet?.walletName || (
            <Skeleton className="h-4 w-20 bg-muted-foreground/50" />
          )}
        </CardTitle>

        <div className="hidden items-center gap-2 sm:flex">
          <Button
            onClick={handleFundWallet}
            className="hidden h-min cursor-pointer "
          >
            <HandCoins className="mr-2 h-4 w-4" />
            Add funds
          </Button>
          <TransferDialog />
          {/* <AddLiquidityDialog /> */}
          <ImportWalletDialog>
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Import
            </Button>
          </ImportWalletDialog>

          <ExportWalletDialog>
            <Button variant="outline">
              <Upload className="mr-2 h-4 w-4" /> Export
            </Button>
          </ExportWalletDialog>
        </div>
      </CardHeader>
      <CardContent className="space-y-1">
        <div className="text-sm">
          {selectedAccount?.address ? (
            <div
              onClick={handleCopyAddress}
              className="flex w-min cursor-pointer items-center gap-2"
            >
              {truncateAddress(selectedAccount?.address)}
              <CopyIcon className="h-3 w-3" />
            </div>
          ) : (
            <Skeleton className="h-3 w-32  rounded-sm bg-muted-foreground/50" />
          )}
        </div>
        <div className="text-4xl font-bold">
          ${usdAmount?.toFixed(2) || "0.00"}
          <span className="ml-1 text-sm text-muted-foreground">USD</span>
        </div>
        <div className="text-sm text-muted-foreground">
          {selectedAccount?.balance
            ? parseFloat(
                Number(formatEther(selectedAccount?.balance)).toFixed(8)
              ).toString()
            : "0"}{" "}
          {networkConfig.unit}
        </div>
      </CardContent>
      <CardFooter className="sm:hidden">
        <div className="mx-auto flex w-full flex-col items-center gap-2">
          <Button className="hidden w-full">
            <HandCoins className="mr-2 h-4 w-4" />
            Add funds
          </Button>
          <TransferDialog />
          <div className="flex w-full items-center gap-2">
            <ImportWalletDialog>
              <Button variant="outline" className="w-full">
                <Download className="mr-2 h-4 w-4" />
                Import
              </Button>
            </ImportWalletDialog>
            <ExportWalletDialog>
              <Button variant="outline" className="w-full">
                <Upload className="mr-2 h-4 w-4" />
                Export
              </Button>
            </ExportWalletDialog>
          </div>
        </div>
      </CardFooter>
    </Card>
  )
})

export default WalletCard
