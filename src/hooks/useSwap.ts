import { useState, useCallback } from 'react';
import { Address } from 'viem';
import { useSwapContract } from './useSwapContract';

export interface TokenInfo {
  address: `0x${string}`;
  decimals: number;
  symbol: string;
}

export interface SwapParams {
  fromToken: TokenInfo;
  toToken: TokenInfo;
  amountIn: string;
  amountOutMin: string;
  recipient: Address;
  isNativeIn?: boolean;
  isNativeOut?: boolean;
  priceImpact?: string;
  slippageTolerance?: string;
}

export const useSwap = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const { executeSwap: executeSwapTx } = useSwapContract();

  const resetState = useCallback(() => {
    setError(null);
    setTxHash(null);
  }, []);

  // Helper function to convert decimal string to bigint with decimals
  const parseTokenAmount = (amount: string, decimals: number): bigint => {
    try {
      // Clean the input
      const cleanAmount = amount.trim();
      
      // Handle scientific notation and normal decimal strings
      const [whole = '0', fraction = ''] = cleanAmount.split('.');
      
      // Pad or truncate fraction to match decimals
      const paddedFraction = fraction.padEnd(decimals, '0').slice(0, decimals);
      
      // Combine and convert to BigInt
      const combined = whole + paddedFraction;
      const value = BigInt(combined);
      
      return value;
    } catch (error) {
      console.error('Error parsing token amount:', { amount, decimals, error });
      throw new Error(`Invalid amount format: ${amount}`);
    }
  };

  const executeSwap = useCallback(async (params: SwapParams): Promise<{ success: boolean; txHash?: string }> => {
    setIsLoading(true);
    resetState();
    
    try {
      const { fromToken, toToken, amountIn, amountOutMin, recipient, isNativeIn } = params;
      
      // Validate inputs
      if (!/^\d+(\.\d+)?$/.test(amountIn) || !/^\d+(\.\d+)?$/.test(amountOutMin)) {
        throw new Error('Invalid amount format');
      }
      
      // Convert amounts to smallest units (wei) - don't remove decimals, parseTokenAmount handles it
      const amountInWei = parseTokenAmount(amountIn, fromToken.decimals);
      const amountOutMinWei = parseTokenAmount(amountOutMin, toToken.decimals);

      console.log("Swap amounts:", {
        amountIn,
        amountInWei: amountInWei.toString(),
        amountOutMin,
        amountOutMinWei: amountOutMinWei.toString(),
        fromToken,
        toToken,
        isNativeIn
      });
      
      // Prepare the path for the swap
      const path = [fromToken.address, toToken.address] as const;
      
      // Execute the swap transaction
      const result = await executeSwapTx({
        amountIn: amountInWei,
        amountOutMin: amountOutMinWei,
        path,
        to: recipient,
        value: isNativeIn ? amountInWei : undefined,
      });

      if (result.success && result.txHash) {
        setTxHash(result.txHash);
        return { success: true, txHash: result.txHash };
      } else {
        throw new Error('Swap execution failed');
      }
    } catch (err) {
      console.error('Swap execution failed:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to execute swap. Please try again.';
      setError(errorMessage);
      return { success: false };
    } finally {
      setIsLoading(false);
    }
  }, [executeSwapTx, resetState]);

  return { 
    executeSwap, 
    isLoading, 
    error,
    txHash,
    reset: resetState
  };
};

export default useSwap;
