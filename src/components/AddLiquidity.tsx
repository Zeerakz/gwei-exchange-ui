import { ArrowLeft } from "lucide-react"
import { formatEther, type TransactionRequest } from "viem"

import { truncateAddress } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface AddLiquidityTransactionProps {
  tokenA: string
  tokenB: string
  amountA: string
  amountB: string
  amountUSD: string
  ethPrice: number
  network: string
  transaction: TransactionRequest
  onAddLiquidity: (transaction: TransactionRequest) => void
  onBack: () => void
}

export default function AddLiquidityTransaction({
  tokenA,
  tokenB,
  amountA,
  amountB,
  amountUSD,
  ethPrice,
  network,
  transaction,
  onAddLiquidity,
  onBack,
}: AddLiquidityTransactionProps) {
  const handleAddLiquidity = () => {
    onAddLiquidity(transaction)
  }

  // Perhitungan untuk total gas fees
  const totalGasFees =
    transaction?.gas && transaction?.maxFeePerGas
      ? transaction.gas * transaction.maxFeePerGas
      : BigInt(0)

  const totalGasFeesUSD = parseFloat(formatEther(totalGasFees)) * ethPrice
  const totalUSD = parseFloat(amountUSD) + totalGasFeesUSD

  return (
    <div className="flex flex-col gap-4">
      <div className="flex-col">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-6 w-6" />
        </Button>

        <div className="w-full">
          <h1 className="text-center text-2xl font-bold">
            Add Liquidity ${amountUSD} in Tokens
          </h1>
          <p className="text-center text-gray-400">
            {amountA} {tokenA} + {amountB} {tokenB}
          </p>
        </div>
      </div>
      <div className="space-y-4">
        <div className="flex justify-between">
          <span className="font-medium text-muted-foreground">Pool Tokens</span>
          <span className="text-right">
            {tokenA}-{tokenB}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="font-medium text-muted-foreground">Network</span>
          <span>{network}</span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex flex-col">
          <span className="font-medium text-muted-foreground">Total</span>
          <span className="text-sm text-muted-foreground/70">
            incl. ~${totalGasFeesUSD.toFixed(2)} network fee
          </span>
        </div>
        <div className="text-right">
          <span className="text-xl font-bold">${totalUSD.toFixed(2)}</span>
          <br />
        </div>
      </div>

      <Button className="w-full py-3" onClick={handleAddLiquidity}>
        Add Liquidity
      </Button>
    </div>
  )
}
