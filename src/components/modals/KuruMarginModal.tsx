"use client"

import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { ArrowDownToLine, ArrowUpFromLine, Wallet, Loader2 } from "lucide-react"
import useMediaQuery from "@/hooks/useMediaQuery"
import { TokenInfo, formatTokenAmount } from "@/config/tokens"
import { useKuruMargin } from "@/hooks/useKuruMargin"
import { notifyPromise } from "@/components/notification/notifications"

interface KuruMarginModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'deposit' | 'withdraw';
  token: TokenInfo;
  walletBalance: number;
  marginBalance: bigint;
  onSuccess?: () => void;
}

const KuruMarginContent: React.FC<{
  mode: 'deposit' | 'withdraw';
  token: TokenInfo;
  walletBalance: number;
  marginBalance: bigint;
  isLoading: boolean;
  amount: string;
  setAmount: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}> = ({ mode, token, walletBalance, marginBalance, isLoading, amount, setAmount, onConfirm, onClose }) => {
  const isDeposit = mode === 'deposit';
  const maxAmount = isDeposit ? walletBalance : Number(formatTokenAmount(marginBalance, token.decimals, 8));
  const inputAmount = parseFloat(amount) || 0;
  const isValidAmount = inputAmount > 0 && inputAmount <= maxAmount;

  return (
    <div className="space-y-4">
      {/* Balance Info */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-card3 p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
            <Wallet className="w-3 h-3" />
            Wallet Balance
          </div>
          <div className="font-semibold">
            {walletBalance.toFixed(6)} {token.symbol}
          </div>
        </div>
        <div className="rounded-lg bg-card3 p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
            <ArrowDownToLine className="w-3 h-3" />
            Kuru Margin
          </div>
          <div className="font-semibold">
            {formatTokenAmount(marginBalance, token.decimals, 6)} {token.symbol}
          </div>
        </div>
      </div>

      {/* Amount Input */}
      <div className="rounded-lg bg-card3 p-3">
        <div className="flex justify-between items-center text-xs text-muted-foreground mb-2">
          <span>{isDeposit ? 'Deposit Amount' : 'Withdraw Amount'}</span>
          <button
            onClick={() => setAmount(maxAmount.toString())}
            className="text-primary hover:text-primary/80"
          >
            MAX
          </button>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="flex-1 border-none bg-transparent text-lg font-semibold focus-visible:ring-0 p-0 h-auto"
          />
          <div className="flex items-center gap-1.5 rounded-full bg-card2 px-2.5 py-1.5 text-xs">
            {token.logoUrl && (
              <img src={token.logoUrl} alt={token.symbol} className="w-5 h-5 rounded-full" />
            )}
            <span className="font-medium">{token.symbol}</span>
          </div>
        </div>
      </div>

      {/* Info Message */}
      <div className="text-xs text-muted-foreground text-center">
        {isDeposit
          ? 'Deposit tokens to Kuru margin account to place limit orders'
          : 'Withdraw tokens from Kuru margin account to your wallet'
        }
      </div>

      {/* Action Button */}
      <div className="flex gap-2">
        <Button
          variant="outline"
          onClick={onClose}
          className="flex-1"
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button
          onClick={onConfirm}
          className={`flex-1 ${isDeposit ? 'bg-green-500 hover:bg-green-600' : 'bg-orange-500 hover:bg-orange-600'}`}
          disabled={isLoading || !isValidAmount}
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              {isDeposit ? (
                <ArrowDownToLine className="w-4 h-4 mr-2" />
              ) : (
                <ArrowUpFromLine className="w-4 h-4 mr-2" />
              )}
              {isDeposit ? 'Deposit' : 'Withdraw'}
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export const KuruMarginModal: React.FC<KuruMarginModalProps> = ({
  isOpen,
  onClose,
  mode,
  token,
  walletBalance,
  marginBalance,
  onSuccess,
}) => {
  const [amount, setAmount] = useState('');
  const { deposit, withdraw, isLoading } = useKuruMargin();
  const isMobile = useMediaQuery("(max-width: 768px)");

  // Reset amount when modal opens
  useEffect(() => {
    if (isOpen) {
      setAmount('');
    }
  }, [isOpen]);

  const handleConfirm = async () => {
    const amountValue = parseFloat(amount);
    if (!amountValue || amountValue <= 0) return;

    const amountBigInt = BigInt(Math.floor(amountValue * Math.pow(10, token.decimals)));

    const action = mode === 'deposit'
      ? deposit(token, amountBigInt)
      : withdraw(token, amountBigInt);

    notifyPromise(
      action.then((result) => {
        if (!result.success) {
          throw new Error(result.error || `${mode} failed`);
        }
        onSuccess?.();
        onClose();
        return {
          title: `${mode === 'deposit' ? 'Deposit' : 'Withdrawal'} successful`,
          description: `${amountValue} ${token.symbol} ${mode === 'deposit' ? 'deposited to' : 'withdrawn from'} Kuru margin`,
          txHash: result.txHash,
        };
      }),
      {
        loading: `${mode === 'deposit' ? 'Depositing' : 'Withdrawing'} ${token.symbol}...`,
        success: (data) => data,
        error: (error: Error) => ({
          title: `${mode === 'deposit' ? 'Deposit' : 'Withdrawal'} failed`,
          description: error.message || 'Transaction failed',
        }),
      }
    );
  };

  const title = mode === 'deposit' ? 'Deposit to Kuru' : 'Withdraw from Kuru';
  const description = mode === 'deposit'
    ? 'Deposit tokens to place limit orders'
    : 'Withdraw tokens to your wallet';

  // Shared content props
  const contentProps = {
    mode,
    token,
    walletBalance,
    marginBalance,
    isLoading,
    amount,
    setAmount,
    onConfirm: handleConfirm,
    onClose,
  };

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle className="flex items-center gap-2">
              {mode === 'deposit' ? (
                <ArrowDownToLine className="w-5 h-5 text-green-500" />
              ) : (
                <ArrowUpFromLine className="w-5 h-5 text-orange-500" />
              )}
              {title}
            </DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="px-4 pb-4">
            <KuruMarginContent {...contentProps} />
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === 'deposit' ? (
              <ArrowDownToLine className="w-5 h-5 text-green-500" />
            ) : (
              <ArrowUpFromLine className="w-5 h-5 text-orange-500" />
            )}
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <KuruMarginContent {...contentProps} />
      </DialogContent>
    </Dialog>
  );
};

export default KuruMarginModal;
