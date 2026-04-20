import { useState, useCallback, useEffect, useMemo } from 'react';
import { useZeroDevBatch, ZeroDevBatchCall } from '@/hooks/useZeroDevBatch';
import { getTokenBySymbol, formatTokenAmount, parseTokenAmount, TokenInfo, getTokenListForNetwork } from '@/config/tokens';
import { networks } from '@/config/network';
import { Address, createPublicClient, http, encodeFunctionData, erc20Abi, isAddress } from 'viem';
import { validateSwapParams, validateSendParams, transactionRateLimit, SecurityValidationResult } from '@/utils/security';
import { createProxyTransport } from '@/lib/rpc-transport';
import networkStore from '@/stores/networkStore';

export interface TokenBalance {
  token: TokenInfo;
  balance: bigint;
  formattedBalance: string;
}

export interface SwapParams {
  fromToken: TokenInfo;
  toToken: TokenInfo;
  amountIn: string;
  amountOutMin: string;
  slippageTolerance?: number;
  recipient?: Address;
}

export interface SendParams {
  token: TokenInfo;
  amount: string;
  recipient: Address;
}

export interface UseTokenManagerReturn {
  // State
  smartAccountAddress: Address | null;
  tokenBalances: Record<string, TokenBalance>;
  isLoadingBalances: boolean;
  isSwapping: boolean;
  isSending: boolean;
  
  // Actions
  refreshBalances: () => Promise<void>;
  swapTokens: (params: SwapParams) => Promise<{ success: boolean; txHash?: string; error?: string }>;
  sendTokens: (params: SendParams) => Promise<{ success: boolean; txHash?: string; error?: string }>;
  
  // Utils
  getTokenBalance: (symbol: string) => TokenBalance | null;
  validateSwapParams: (params: SwapParams) => string | null;
  validateSendParams: (params: SendParams) => string | null;
  
  // Constants
  tokens: TokenInfo[];
  supportedTokens: TokenInfo[];
}

export const useTokenManager = (routerAddress: Address): UseTokenManagerReturn => {
  const [smartAccountAddress, setSmartAccountAddress] = useState<Address | null>(null);
  const [tokenBalances, setTokenBalances] = useState<Record<string, TokenBalance>>({});
  const [isLoadingBalances, setIsLoadingBalances] = useState(false);
  const [isSwapping, setIsSwapping] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const { executeBatch, getSmartAccountAddress } = useZeroDevBatch();

  // Get current network from store
  const currentNetwork = networkStore.currentNetwork;

  // Create public client for reading blockchain data (network-aware)
  const publicClient = useMemo(() => createPublicClient({
    chain: networks[currentNetwork].viemChain,
    transport: createProxyTransport(currentNetwork),
  }), [currentNetwork]);

  // Get supported tokens for current network
  const supportedTokens = useMemo(() => getTokenListForNetwork(currentNetwork), [currentNetwork]);

  // Initialize smart account
  useEffect(() => {
    const initSmartAccount = async () => {
      try {
        const address = await getSmartAccountAddress();
        setSmartAccountAddress(address);
      } catch (error) {
        console.error('TokenManager: Failed to get smart account address:', error);
      }
    };

    initSmartAccount();
  }, [getSmartAccountAddress]);

  // Refresh token balances
  const refreshBalances = useCallback(async () => {
    if (!smartAccountAddress) return;

    setIsLoadingBalances(true);
    const newBalances: Record<string, TokenBalance> = {};

    try {
      // Get balances for all supported tokens
      const balancePromises = supportedTokens.map(async (token) => {
        try {
          let balance: bigint;
          
          if (token.isNative) {
            // For native tokens (MON), get native balance from the smart account
            console.log(`TokenManager: Fetching native balance for ${token.symbol}`);
            balance = await publicClient.getBalance({ address: smartAccountAddress });
          } else {
            // For ERC20 tokens
            console.log(`TokenManager: Fetching ERC20 balance for ${token.symbol} at ${token.address}`);
            balance = await publicClient.readContract({
              address: token.address,
              abi: erc20Abi,
              functionName: 'balanceOf',
              args: [smartAccountAddress],
            });
          }
          
          newBalances[token.symbol] = {
            token,
            balance,
            formattedBalance: formatTokenAmount(balance, token.decimals, 6),
          };
          
          console.log(`TokenManager: ${token.symbol} balance: ${formatTokenAmount(balance, token.decimals, 6)}`);
        } catch (error) {
          console.error(`TokenManager: Failed to fetch balance for ${token.symbol}:`, error);
          newBalances[token.symbol] = {
            token,
            balance: 0n,
            formattedBalance: '0',
          };
        }
      });

      await Promise.all(balancePromises);
      setTokenBalances(newBalances);
    } catch (error) {
      console.error('TokenManager: Failed to fetch token balances:', error);
    } finally {
      setIsLoadingBalances(false);
    }
  }, [smartAccountAddress, supportedTokens, publicClient]);

  // Auto-refresh balances when smart account is set
  useEffect(() => {
    if (smartAccountAddress) {
      refreshBalances();
    }
  }, [smartAccountAddress, refreshBalances]);

  // Enhanced validation functions with security checks
  const validateSwapParamsInternal = useCallback((params: SwapParams): string | null => {
    try {
      const fromBalance = tokenBalances[params.fromToken.symbol];
      const validation = validateSwapParams({
        fromToken: params.fromToken,
        toToken: params.toToken,
        amountIn: params.amountIn,
        amountOutMin: params.amountOutMin,
        recipient: params.recipient || smartAccountAddress || '',
        slippageTolerance: params.slippageTolerance || 1,
        fromBalance: fromBalance?.balance,
        senderAddress: smartAccountAddress || undefined,
      });

      return validation.isValid ? null : validation.error || 'Invalid swap parameters';
    } catch (error) {
      return 'Invalid swap parameters';
    }
  }, [tokenBalances, smartAccountAddress]);

  const validateSendParamsInternal = useCallback((params: SendParams): string | null => {
    try {
      const tokenBalance = tokenBalances[params.token.symbol];
      const validation = validateSendParams({
        token: params.token,
        amount: params.amount,
        recipient: params.recipient,
        balance: tokenBalance?.balance,
        senderAddress: smartAccountAddress || undefined,
      });

      return validation.isValid ? null : validation.error || 'Invalid send parameters';
    } catch (error) {
      return 'Invalid send parameters';
    }
  }, [tokenBalances, smartAccountAddress]);

  // Swap tokens using Account Abstraction with security checks
  const swapTokens = useCallback(async (params: SwapParams) => {
    if (!smartAccountAddress) {
      return { success: false, error: 'Smart account not available' };
    }

    // Rate limiting check
    const rateLimitKey = `swap_${smartAccountAddress}`;
    if (!transactionRateLimit.checkLimit(rateLimitKey)) {
      return { 
        success: false, 
        error: 'Rate limit exceeded. Please wait before attempting another swap.' 
      };
    }

    // Enhanced security validation
    const validationError = validateSwapParamsInternal(params);
    if (validationError) {
      return { success: false, error: validationError };
    }

    setIsSwapping(true);
    
    try {
      const amountIn = parseTokenAmount(params.amountIn, params.fromToken.decimals);
      const amountOutMin = parseTokenAmount(params.amountOutMin, params.toToken.decimals);
      const deadline = Math.floor(Date.now() / 1000) + 1200; // 20 minutes
      const recipient = params.recipient || smartAccountAddress;

      console.log('TokenManager: Executing token swap:', {
        from: params.fromToken.symbol,
        to: params.toToken.symbol,
        amountIn: params.amountIn,
        amountOutMin: params.amountOutMin,
      });

      // Create batch calls for approve + swap
      const batchCalls: ZeroDevBatchCall[] = [
        // 1. Approve router to spend tokens
        {
          to: params.fromToken.address,
          data: encodeFunctionData({
            abi: erc20Abi,
            functionName: 'approve',
            args: [routerAddress, amountIn],
          }),
          value: 0n,
        },
        // 2. Execute swap
        {
          to: routerAddress,
          data: encodeFunctionData({
            abi: [
              {
                inputs: [
                  { internalType: "uint256", name: "amountIn", type: "uint256" },
                  { internalType: "uint256", name: "amountOutMin", type: "uint256" },
                  { internalType: "address[]", name: "path", type: "address[]" },
                  { internalType: "address", name: "to", type: "address" },
                  { internalType: "uint256", name: "deadline", type: "uint256" }
                ],
                name: "swapExactTokensForTokens",
                outputs: [{ internalType: "uint256[]", name: "amounts", type: "uint256[]" }],
                stateMutability: "nonpayable",
                type: "function"
              }
            ],
            functionName: 'swapExactTokensForTokens',
            args: [
              amountIn,
              amountOutMin,
              [params.fromToken.address, params.toToken.address],
              recipient,
              BigInt(deadline),
            ],
          }),
          value: 0n,
        },
      ];

      const result = await executeBatch(batchCalls);

      if (result.success) {
        console.log('TokenManager: ✅ Swap completed successfully');
        // Refresh balances after successful swap
        await refreshBalances();
        return { success: true, txHash: result.txHash };
      } else {
        console.error('TokenManager: ❌ Swap failed:', result.error);
        return { success: false, error: result.error || 'Swap failed' };
      }
    } catch (error) {
      console.error('TokenManager: Swap execution failed:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    } finally {
      setIsSwapping(false);
    }
  }, [smartAccountAddress, routerAddress, validateSwapParamsInternal, executeBatch, refreshBalances]);

  // Send tokens using Account Abstraction with security checks
  const sendTokens = useCallback(async (params: SendParams) => {
    if (!smartAccountAddress) {
      return { success: false, error: 'Smart account not available' };
    }

    // Rate limiting check
    const rateLimitKey = `send_${smartAccountAddress}`;
    if (!transactionRateLimit.checkLimit(rateLimitKey)) {
      return { 
        success: false, 
        error: 'Rate limit exceeded. Please wait before attempting another send.' 
      };
    }

    // Enhanced security validation
    const validationError = validateSendParamsInternal(params);
    if (validationError) {
      return { success: false, error: validationError };
    }

    setIsSending(true);
    
    try {
      const amount = parseTokenAmount(params.amount, params.token.decimals);

      console.log('TokenManager: Executing token send:', {
        token: params.token.symbol,
        amount: params.amount,
        recipient: params.recipient,
        isNative: params.token.isNative,
      });

      // Create batch call for token transfer
      const batchCalls: ZeroDevBatchCall[] = [];

      if (params.token.isNative) {
        // For native tokens (MON), send directly to the recipient
        batchCalls.push({
          to: params.recipient,
          data: '0x',
          value: amount,
        });
      } else {
        // For ERC20 tokens, use transfer function
        batchCalls.push({
          to: params.token.address,
          data: encodeFunctionData({
            abi: erc20Abi,
            functionName: 'transfer',
            args: [params.recipient, amount],
          }),
          value: 0n,
        });
      }

      const result = await executeBatch(batchCalls);

      if (result.success) {
        console.log('TokenManager: ✅ Send completed successfully');
        // Refresh balances after successful send
        await refreshBalances();
        return { success: true, txHash: result.txHash };
      } else {
        console.error('TokenManager: ❌ Send failed:', result.error);
        return { success: false, error: result.error || 'Send failed' };
      }
    } catch (error) {
      console.error('TokenManager: Send execution failed:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    } finally {
      setIsSending(false);
    }
  }, [smartAccountAddress, validateSendParamsInternal, executeBatch, refreshBalances]);

  // Utility function to get token balance
  const getTokenBalance = useCallback((symbol: string): TokenBalance | null => {
    return tokenBalances[symbol] || null;
  }, [tokenBalances]);

  return {
    // State
    smartAccountAddress,
    tokenBalances,
    isLoadingBalances,
    isSwapping,
    isSending,
    
    // Actions
    refreshBalances,
    swapTokens,
    sendTokens,
    
    // Utils
    getTokenBalance,
    validateSwapParams: validateSwapParamsInternal,
    validateSendParams: validateSendParamsInternal,
    
    // Constants
    tokens: supportedTokens,
    supportedTokens,
  };
};