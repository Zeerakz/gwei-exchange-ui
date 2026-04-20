"use client"

import React from 'react';
import { Button } from "@/components/ui/button"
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
import { ArrowRight, AlertTriangle } from "lucide-react"
import useMediaQuery from "@/hooks/useMediaQuery"

interface SwapConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading: boolean;
  orderDetails: {
    side: 'buy' | 'sell';
    fromToken: {
      symbol: string;
      amount: number;
    };
    toToken: {
      symbol: string;
      expectedAmount: bigint;
      minAmount: bigint;
      decimals: number;
    };
    orderType: 'limit' | 'market';
    price?: number;
    priceImpactBPS: number;
    slippageBPS: number;
    estimatedGas: bigint;
    route?: string[];
  };
}

/**
 * Format number without trailing zeros
 */
function formatNumber(value: number, maxDecimals: number = 6): string {
  if (value === 0) return '0';
  const formatted = value.toFixed(maxDecimals);
  if (formatted.includes('.')) {
    return formatted.replace(/\.?0+$/, '');
  }
  return formatted;
}

/**
 * Format bigint token amount without trailing zeros
 */
function formatTokenAmount(amount: bigint, decimals: number, maxDisplay: number = 6): string {
  if (amount === 0n) return '0';

  const divisor = BigInt(10 ** decimals);
  const wholePart = amount / divisor;
  const fractionalPart = amount % divisor;

  if (fractionalPart === 0n) {
    return wholePart.toString();
  }

  let fractionalStr = fractionalPart.toString().padStart(decimals, '0');
  fractionalStr = fractionalStr.slice(0, maxDisplay);
  fractionalStr = fractionalStr.replace(/0+$/, '');

  if (fractionalStr === '') {
    return wholePart.toString();
  }

  return `${wholePart}.${fractionalStr}`;
}

/**
 * Format gas amount (18 decimals) without trailing zeros
 */
function formatGas(amount: bigint): string {
  if (amount === 0n) return '0.0002';
  const formatted = formatTokenAmount(amount, 18, 6);
  return formatted === '0' ? '0.0002' : formatted;
}

// Shared content component
const SwapConfirmationContent: React.FC<{
  orderDetails: SwapConfirmationModalProps['orderDetails'];
  isLoading: boolean;
  onConfirm: () => void;
  onClose: () => void;
}> = ({ orderDetails, isLoading, onConfirm, onClose }) => {
  const isBuy = orderDetails.side === 'buy';
  const priceImpactPercent = (orderDetails.priceImpactBPS / 100).toFixed(2);
  const slippagePercent = (orderDetails.slippageBPS / 100).toFixed(2);
  const isHighPriceImpact = orderDetails.priceImpactBPS > 100;

  const fromAmount = formatNumber(orderDetails.fromToken.amount);
  const toAmount = formatTokenAmount(orderDetails.toToken.expectedAmount, orderDetails.toToken.decimals);
  const minAmount = formatTokenAmount(orderDetails.toToken.minAmount, orderDetails.toToken.decimals);
  const gasAmount = formatGas(orderDetails.estimatedGas);

  const routePath = orderDetails.route && orderDetails.route.length > 0
    ? orderDetails.route.join(' → ')
    : null;

  return (
    <>
      {/* Swap Preview - Horizontal layout */}
      <div className="bg-card3 rounded-lg p-3 mx-4 sm:mx-0">
        <div className="flex items-center justify-between gap-2">
          {/* From */}
          <div className="flex-1 text-center">
            <span className="text-muted-foreground text-[10px] block mb-1">You Pay</span>
            <span className="text-white font-medium text-sm block">{fromAmount}</span>
            <span className="text-muted-foreground text-xs">{orderDetails.fromToken.symbol}</span>
          </div>

          {/* Arrow */}
          <div className="bg-card2 rounded-full p-1.5 flex-shrink-0">
            <ArrowRight className="w-4 h-4 text-muted-foreground" />
          </div>

          {/* To */}
          <div className="flex-1 text-center">
            <span className="text-muted-foreground text-[10px] block mb-1">You Receive</span>
            <span className={`font-medium text-sm block ${isBuy ? 'text-green-500' : 'text-red-500'}`}>
              ~{toAmount}
            </span>
            <span className="text-muted-foreground text-xs">{orderDetails.toToken.symbol}</span>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="space-y-2 text-xs px-4 sm:px-0 my-5 sm:my-0">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Order Type</span>
          <span className="text-white capitalize">{orderDetails.orderType}</span>
        </div>

        {routePath && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">Route</span>
            <span className="text-blue-400">{routePath}</span>
          </div>
        )}

        <div className="flex justify-between">
          <span className="text-muted-foreground">Price Impact</span>
          <span className={isHighPriceImpact ? 'text-red-500' : 'text-green-500'}>
            {priceImpactPercent}%
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-muted-foreground">Slippage Tolerance</span>
          <span className="text-white">{slippagePercent}%</span>
        </div>

        <div className="flex justify-between">
          <span className="text-muted-foreground">Min. Received</span>
          <span className="text-white">
            {minAmount} {orderDetails.toToken.symbol}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-muted-foreground">Est. Gas Fee</span>
          <span className="text-white">~{gasAmount} MON</span>
        </div>
      </div>

      {/* High Price Impact Warning */}
      {isHighPriceImpact && (
        <div className="flex items-center gap-2 bg-red-500/10 rounded-lg p-2 text-xs mx-4 sm:mx-0">
          <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
          <span className="text-red-400">
            High price impact! You may receive significantly less than expected.
          </span>
        </div>
      )}

      {/* Buttons */}
      <div className="flex gap-2 mt-2 px-4 pb-4 sm:px-0 sm:pb-0">
        <Button
          onClick={onConfirm}
          disabled={isLoading}
          className={`flex-1 text-white ${
            isBuy
              ? 'bg-green-500 hover:bg-green-600'
              : 'bg-red-500 hover:bg-red-600'
          }`}
        >
          {isLoading ? 'Processing...' : `Confirm ${isBuy ? 'Buy' : 'Sell'}`}
        </Button>
        <Button
          variant="outline"
          onClick={onClose}
          disabled={isLoading}
          className="flex-1 border-card3"
        >
          Cancel
        </Button>
      </div>
    </>
  );
};

export const SwapConfirmationModal: React.FC<SwapConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
  orderDetails,
}) => {
  const isDesktop = useMediaQuery("(min-width: 640px)");
  const isBuy = orderDetails.side === 'buy';

  // Desktop: Dialog
  if (isDesktop) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-[400px] bg-card2 border-card3">
          <DialogHeader>
            <DialogTitle className={`text-lg font-semibold ${isBuy ? 'text-green-500' : 'text-red-500'}`}>
              Confirm {isBuy ? 'Buy' : 'Sell'} Order
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs">
              Review your swap details before confirming
            </DialogDescription>
          </DialogHeader>

          <SwapConfirmationContent
            orderDetails={orderDetails}
            isLoading={isLoading}
            onConfirm={onConfirm}
            onClose={onClose}
          />
        </DialogContent>
      </Dialog>
    );
  }

  // Mobile: Drawer
  return (
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="bg-card2 border-card3">
        <DrawerHeader className="text-left">
          <DrawerTitle className={`text-lg font-semibold ${isBuy ? 'text-green-500' : 'text-red-500'}`}>
            Confirm {isBuy ? 'Buy' : 'Sell'} Order
          </DrawerTitle>
          <DrawerDescription className="text-muted-foreground text-xs">
            Review your swap details before confirming
          </DrawerDescription>
        </DrawerHeader>

        <SwapConfirmationContent
          orderDetails={orderDetails}
          isLoading={isLoading}
          onConfirm={onConfirm}
          onClose={onClose}
        />
      </DrawerContent>
    </Drawer>
  );
};

export default SwapConfirmationModal;
