import { useState, useCallback, useMemo } from 'react';
import { useWallets } from '@/providers/wallet-provider';
import { useTurnkey } from '@turnkey/react-wallet-kit';
import { getTurnkeyWalletClient } from '@/lib/web3';
import {
  createPublicClient,
  Address,
  encodeFunctionData,
  serializeTransaction,
  Hex,
} from 'viem';
import { createProxyTransport } from '@/lib/rpc-transport';
import { networks } from '@/config/network';
import networkStore from '@/stores/networkStore';
import type { KuruMarketParams } from './useKuruMarket';

// OrderBook ABI (minimal - just what we need for limit orders)
const ORDERBOOK_ABI = [
  {
    type: 'function',
    name: 'addBuyOrder',
    inputs: [
      { name: '_price', type: 'uint32' },
      { name: 'size', type: 'uint96' },
      { name: '_postOnly', type: 'bool' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'addSellOrder',
    inputs: [
      { name: '_price', type: 'uint32' },
      { name: 'size', type: 'uint96' },
      { name: '_postOnly', type: 'bool' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
] as const;

export interface LimitOrderParams {
  orderbookAddress: Address;
  marketParams: KuruMarketParams; // Pass market params directly (from API, no RPC)
  price: number; // Price in quote token per base token
  size: number; // Size in base token units
  isBuy: boolean;
  postOnly?: boolean;
}

export interface LimitOrderResult {
  success: boolean;
  txHash?: string;
  error?: string;
}

export interface UseKuruLimitOrderReturn {
  placeLimitOrder: (params: LimitOrderParams) => Promise<LimitOrderResult>;
  isLoading: boolean;
  isConnected: boolean;
}

export const useKuruLimitOrder = (): UseKuruLimitOrderReturn => {
  const [isLoading, setIsLoading] = useState(false);

  const { httpClient, signTransaction, wallets, session } = useTurnkey();
  const { state } = useWallets();
  const { selectedAccount } = state;

  const currentNetwork = networkStore.currentNetwork;
  const networkConfig = networks[currentNetwork];

  const isAuthenticated = useMemo(
    () => !!(httpClient && selectedAccount?.address && session?.organizationId),
    [httpClient, selectedAccount?.address, session?.organizationId]
  );

  const publicClient = useMemo(() => {
    return createPublicClient({
      transport: createProxyTransport(currentNetwork),
      chain: networkConfig.viemChain,
    });
  }, [currentNetwork, networkConfig]);

  /**
   * Place a limit order on Kuru orderbook
   * Market params are passed from the API (no RPC call needed)
   */
  const placeLimitOrder = useCallback(
    async (params: LimitOrderParams): Promise<LimitOrderResult> => {
      if (!isAuthenticated || !selectedAccount?.address || !httpClient || !signTransaction) {
        return { success: false, error: 'Not authenticated' };
      }

      setIsLoading(true);

      try {
        const { marketParams } = params;

        const walletClient = await getTurnkeyWalletClient(
          httpClient as any,
          selectedAccount.address,
          currentNetwork
        );

        if (!walletClient) {
          throw new Error('Failed to create wallet client');
        }

        // Convert price and size to contract precision
        // Price: price * pricePrecision
        // Size: size * sizePrecision
        let scaledPrice = BigInt(Math.floor(params.price * marketParams.pricePrecision));
        const scaledSize = BigInt(Math.floor(params.size * marketParams.sizePrecision));

        // Round price to nearest tick size (auto-adjust instead of throwing error)
        const tickSize = BigInt(marketParams.tickSize);
        if (tickSize > 0n && scaledPrice % tickSize !== 0n) {
          // Round down to nearest tick size
          scaledPrice = (scaledPrice / tickSize) * tickSize;
          console.log(`[KuruLimitOrder] Price rounded to tick size: ${scaledPrice.toString()}`);
        }

        // Validate against min/max size
        const minSize = BigInt(marketParams.minSize);
        const maxSize = BigInt(marketParams.maxSize);
        if (minSize > 0n && scaledSize < minSize) {
          throw new Error(`Size too small. Minimum: ${marketParams.minSize / marketParams.sizePrecision}`);
        }
        if (maxSize > 0n && scaledSize > maxSize) {
          throw new Error(`Size too large. Maximum: ${marketParams.maxSize / marketParams.sizePrecision}`);
        }

        console.log('[KuruLimitOrder] Placing order:', {
          isBuy: params.isBuy,
          price: params.price,
          size: params.size,
          scaledPrice: scaledPrice.toString(),
          scaledSize: scaledSize.toString(),
          postOnly: params.postOnly ?? false,
          orderbookAddress: params.orderbookAddress,
        });

        // Encode function call
        const functionName = params.isBuy ? 'addBuyOrder' : 'addSellOrder';
        const orderData = encodeFunctionData({
          abi: ORDERBOOK_ABI,
          functionName,
          args: [
            Number(scaledPrice), // uint32
            scaledSize, // uint96
            params.postOnly ?? false,
          ],
        });

        const orderRequest = await walletClient.prepareTransactionRequest({
          to: params.orderbookAddress,
          data: orderData,
        });

        const unsignedOrder = serializeTransaction({
          chainId: networkConfig.viemChain.id,
          gas: orderRequest.gas,
          maxFeePerGas: orderRequest.maxFeePerGas,
          maxPriorityFeePerGas: orderRequest.maxPriorityFeePerGas,
          nonce: orderRequest.nonce,
          to: orderRequest.to,
          data: orderData,
        });

        const walletAccount = wallets
          .flatMap((wallet) => wallet.accounts)
          .find((account) => account.address === selectedAccount.address);

        if (!walletAccount) throw new Error('Wallet account not found');

        const signedOrder = await signTransaction({
          unsignedTransaction: unsignedOrder,
          transactionType: 'TRANSACTION_TYPE_ETHEREUM',
          walletAccount,
        });

        const prefixedOrder = signedOrder.startsWith('0x') ? signedOrder : `0x${signedOrder}`;

        const orderTx = await publicClient.sendRawTransaction({
          serializedTransaction: prefixedOrder as Hex,
        });

        await publicClient.waitForTransactionReceipt({ hash: orderTx, timeout: 60000 });

        console.log('[KuruLimitOrder] Order placed successfully:', orderTx);

        return { success: true, txHash: orderTx };
      } catch (error: any) {
        console.error('[KuruLimitOrder] Failed to place order:', error);
        return { success: false, error: error.message || 'Failed to place order' };
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, selectedAccount?.address, httpClient, signTransaction, wallets, publicClient, currentNetwork, networkConfig]
  );

  return {
    placeLimitOrder,
    isLoading,
    isConnected: isAuthenticated,
  };
};
