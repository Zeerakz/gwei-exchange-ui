import { useCallback } from 'react';
import { useTurnkey } from '@turnkey/react-wallet-kit';
import { useWallets } from "@/providers/wallet-provider";

// Interface for swap parameters
interface SwapParams {
  amountIn: bigint;
  amountOutMin: bigint;
  path: readonly `0x${string}`[];
  to: `0x${string}`;
  value?: bigint;
}

export function useSwapContract() {
  const { httpClient, user, session } = useTurnkey();
  const { state } = useWallets();
  const { selectedAccount } = state;

  const executeSwap = useCallback(async (params: SwapParams) => {
    const { amountIn, amountOutMin, path, to, value } = params;

    try {
      // Get the active Turnkey client
      if (!httpClient || !session?.organizationId) {
        throw new Error('No active Turnkey session found');
      }

      if (!selectedAccount?.address) {
        throw new Error('No account selected');
      }

      console.log('Executing swap with params:', {
        amountIn: amountIn.toString(),
        amountOutMin: amountOutMin.toString(),
        path,
        to,
        value: value?.toString() || '0',
        signer: selectedAccount.address
      });

      // Use the new swap utility
      const { executeSwapTransaction } = await import('@/lib/swap');

      const result = await executeSwapTransaction(
        httpClient as any,
        selectedAccount.address,
        {
          amountIn,
          amountOutMin,
          path,
          to,
        }
      );

      if (result.success) {
        return { success: true, txHash: result.txHash };
      } else {
        throw new Error(result.error || 'Swap execution failed');
      }
    } catch (error) {
      console.error('Transaction failed:', error);
      throw error;
    }
  }, [httpClient, session?.organizationId, selectedAccount?.address]);

  return {
    executeSwap,
  };
}
