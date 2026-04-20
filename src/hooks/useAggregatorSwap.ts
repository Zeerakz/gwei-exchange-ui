import { useState, useCallback, useMemo } from 'react';
import { useWallets } from '@/providers/wallet-provider';
import { useTurnkey } from '@turnkey/react-wallet-kit';
import { useUser } from '@/hooks/use-user';
import { getTurnkeyWalletClient } from '@/lib/web3';
import {
  createPublicClient,
  Address,
  encodeFunctionData,
  erc20Abi,
  maxUint256,
  serializeTransaction,
  Hex,
} from 'viem';
import { DEFAULT_NETWORK, networks } from '@/config/network';
import { createProxyTransport } from '@/lib/rpc-transport';
import { TokenInfo, detectWrapUnwrap, isNativeMON, getSwapAddress, getWMONAddress } from '@/config/tokens';
import { getDexAggregatorAddress } from '@/config/contracts';
import networkStore from '@/stores/networkStore';

// Legacy export for backward compatibility (defaults to testnet)
export const AGGREGATOR_ADDRESS: Address = '0xa6a76374ce82f437F3CA1CaFcC8566401dC966D5';

// Aggregator ABI (swapWithBestRoute function - matches deployed contract)
const AGGREGATOR_ABI = [
  {
    inputs: [
      { internalType: 'address', name: 'tokenIn', type: 'address' },
      { internalType: 'address', name: 'tokenOut', type: 'address' },
      { internalType: 'uint256', name: 'amountIn', type: 'uint256' },
      { internalType: 'uint256', name: 'amountOutMin', type: 'uint256' },
      { internalType: 'uint256', name: 'deadline', type: 'uint256' },
    ],
    name: 'swapWithBestRoute',
    outputs: [
      { internalType: 'uint256', name: 'amountOut', type: 'uint256' },
      { internalType: 'uint256', name: 'priceImpactBPS', type: 'uint256' },
    ],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

// WMON ABI for wrap/unwrap operations
const WMON_ABI = [
  {
    name: 'deposit',
    type: 'function',
    stateMutability: 'payable',
    inputs: [],
    outputs: [],
  },
  {
    name: 'withdraw',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'wad', type: 'uint256' }],
    outputs: [],
  },
] as const;

// Types
export interface AggregatorSwapParams {
  tokenIn: TokenInfo;
  tokenOut: TokenInfo;
  amountIn: bigint;
  amountOutMin: bigint;
  deadline?: number; // Unix timestamp, default: now + 20 minutes
  maxPriceImpactBPS?: number; // Not used by contract, but kept for UI display
}

export interface AggregatorSwapResult {
  success: boolean;
  txHash?: string;
  amountOut?: bigint;
  priceImpactBPS?: number;
  error?: string;
}

export interface UseAggregatorSwapReturn {
  executeSwap: (params: AggregatorSwapParams) => Promise<AggregatorSwapResult>;
  isLoading: boolean;
  lastResult: AggregatorSwapResult | null;
  isConnected: boolean;
}

/**
 * Execute wrap (MON -> WMON) or unwrap (WMON -> MON) operation
 * This is a 1:1 ratio operation using the WMON contract
 */
async function executeWrapUnwrap(
  operation: 'wrap' | 'unwrap',
  amount: bigint,
  userAddress: Address,
  walletClient: any,
  wallets: any[],
  signTransaction: any,
  publicClient: any,
  wmonAddress: Address,
  chainId: number
): Promise<AggregatorSwapResult> {
  try {
    let txData: `0x${string}`;
    let txValue: bigint = 0n;

    if (operation === 'wrap') {
      // Wrap: Send MON, receive WMON (1:1)
      // Call deposit() with MON value
      txData = encodeFunctionData({
        abi: WMON_ABI,
        functionName: 'deposit',
      });
      txValue = amount; // Send native MON as value

      // Check native balance
      const nativeBalance = await publicClient.getBalance({ address: userAddress });
      if (nativeBalance < amount) {
        throw new Error(`Insufficient MON balance. Have: ${nativeBalance.toString()}, Need: ${amount.toString()}`);
      }
    } else {
      // Unwrap: Burn WMON, receive MON (1:1)
      // Call withdraw(amount)
      txData = encodeFunctionData({
        abi: WMON_ABI,
        functionName: 'withdraw',
        args: [amount],
      });

      // Check WMON balance
      const wmonBalance = await publicClient.readContract({
        address: wmonAddress,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [userAddress],
      });
      if (wmonBalance < amount) {
        throw new Error(`Insufficient WMON balance. Have: ${wmonBalance.toString()}, Need: ${amount.toString()}`);
      }
    }

    console.log(`Executing ${operation}:`, { amount: amount.toString(), txValue: txValue.toString() });

    // Prepare transaction
    const txRequest = await walletClient.prepareTransactionRequest({
      to: wmonAddress,
      data: txData,
      value: txValue,
    });

    // Serialize unsigned transaction
    const unsignedTx = serializeTransaction({
      chainId,
      gas: txRequest.gas,
      maxFeePerGas: txRequest.maxFeePerGas,
      maxPriorityFeePerGas: txRequest.maxPriorityFeePerGas,
      nonce: txRequest.nonce,
      to: txRequest.to,
      data: txData,
      value: txValue,
    });

    // Find wallet account
    const walletAccount = wallets
      .flatMap((wallet: any) => wallet.accounts)
      .find((account: any) => account.address === userAddress);

    if (!walletAccount) {
      throw new Error("Selected account not found in wallets");
    }

    // Sign with Turnkey
    const signedTx = await signTransaction({
      unsignedTransaction: unsignedTx,
      transactionType: "TRANSACTION_TYPE_ETHEREUM",
      walletAccount,
    });

    // Add 0x prefix if needed
    const prefixedTx = signedTx.startsWith("0x") ? signedTx : `0x${signedTx}`;

    // Send raw transaction
    const txHash = await publicClient.sendRawTransaction({
      serializedTransaction: prefixedTx as Hex,
    });

    console.log(`${operation} transaction sent:`, txHash);

    // Wait for confirmation
    await publicClient.waitForTransactionReceipt({
      hash: txHash,
      timeout: 60000,
    });

    console.log(`${operation} confirmed!`);

    return {
      success: true,
      txHash,
      amountOut: amount, // 1:1 ratio
    };
  } catch (error: any) {
    console.error(`${operation} failed:`, error);
    return {
      success: false,
      error: error.message || `${operation} failed`,
    };
  }
}

export const useAggregatorSwap = (): UseAggregatorSwapReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [lastResult, setLastResult] = useState<AggregatorSwapResult | null>(null);

  const { httpClient, signTransaction, wallets, session } = useTurnkey();
  const { state } = useWallets();
  const { selectedAccount } = state;

  // Get current network from store
  const currentNetwork = networkStore.currentNetwork;
  const networkConfig = networks[currentNetwork];

  // Get network-specific addresses
  const aggregatorAddress = useMemo(() => getDexAggregatorAddress(currentNetwork), [currentNetwork]);
  const wmonAddress = useMemo(() => getWMONAddress(currentNetwork) as Address, [currentNetwork]);

  // Check if authenticated
  const isAuthenticated = useMemo(
    () => !!(httpClient && selectedAccount?.address && session?.organizationId),
    [httpClient, selectedAccount?.address, session?.organizationId]
  );

  // Create public client for current network
  const publicClient = useMemo(() => {
    return createPublicClient({
      transport: createProxyTransport(currentNetwork),
      chain: networkConfig.viemChain,
    });
  }, [currentNetwork, networkConfig]);

  // Execute swap via aggregator contract
  const executeSwap = useCallback(
    async (params: AggregatorSwapParams): Promise<AggregatorSwapResult> => {
      if (!isAuthenticated || !selectedAccount?.address || !httpClient || !signTransaction) {
        return {
          success: false,
          error: 'Not authenticated. Please connect your wallet.',
        };
      }

      setIsLoading(true);
      setLastResult(null);

      try {
        // Create wallet client for transaction preparation (network-aware)
        const walletClient = await getTurnkeyWalletClient(
          httpClient as any,
          selectedAccount.address,
          currentNetwork
        );

        if (!walletClient) {
          throw new Error('Failed to create wallet client');
        }

        console.log(`[Swap] Wallet client created for network: ${currentNetwork}`);

        const userAddress = walletClient.account!.address;
        console.log('Aggregator Swap: Using account:', userAddress);

        // Detect wrap/unwrap operation
        const wrapUnwrapOp = detectWrapUnwrap(params.tokenIn, params.tokenOut);

        // Handle wrap (MON → WMON) operation
        if (wrapUnwrapOp === 'wrap') {
          console.log('Executing WRAP: MON → WMON');
          return await executeWrapUnwrap(
            'wrap',
            params.amountIn,
            userAddress,
            walletClient,
            wallets,
            signTransaction,
            publicClient,
            wmonAddress,
            networkConfig.viemChain.id
          );
        }

        // Handle unwrap (WMON → MON) operation
        if (wrapUnwrapOp === 'unwrap') {
          console.log('Executing UNWRAP: WMON → MON');
          return await executeWrapUnwrap(
            'unwrap',
            params.amountIn,
            userAddress,
            walletClient,
            wallets,
            signTransaction,
            publicClient,
            wmonAddress,
            networkConfig.viemChain.id
          );
        }

        // For MON → Token swaps, check native balance
        // For Token → Token swaps, check ERC20 balance
        const isFromNative = isNativeMON(params.tokenIn);

        let tokenBalance: bigint;
        if (isFromNative) {
          // Check native MON balance
          tokenBalance = await publicClient.getBalance({ address: userAddress });
          console.log('Native MON balance:', tokenBalance.toString());
        } else {
          // Check ERC20 token balance
          tokenBalance = await publicClient.readContract({
            address: params.tokenIn.address,
            abi: erc20Abi,
            functionName: 'balanceOf',
            args: [userAddress],
          });
          console.log('Token balance:', tokenBalance.toString());
        }

        if (tokenBalance < params.amountIn) {
          throw new Error(
            `Insufficient ${params.tokenIn.symbol} balance. Have: ${tokenBalance.toString()}, Need: ${params.amountIn.toString()}`
          );
        }

        // For MON → Token swap, need to wrap MON to WMON first
        if (isFromNative) {
          console.log('MON → Token swap: Wrapping MON to WMON first...');
          console.log(`[Wrap] Network: ${currentNetwork}, WMON address: ${wmonAddress}`);

          const wrapData = encodeFunctionData({
            abi: WMON_ABI,
            functionName: 'deposit',
          });

          // Prepare wrap transaction
          const wrapRequest = await walletClient.prepareTransactionRequest({
            to: wmonAddress,
            data: wrapData,
            value: params.amountIn,
          });

          // Serialize and sign
          const unsignedWrap = serializeTransaction({
            chainId: networkConfig.viemChain.id,
            gas: wrapRequest.gas,
            maxFeePerGas: wrapRequest.maxFeePerGas,
            maxPriorityFeePerGas: wrapRequest.maxPriorityFeePerGas,
            nonce: wrapRequest.nonce,
            to: wrapRequest.to,
            data: wrapData,
            value: params.amountIn,
          });

          const walletAccount = wallets
            .flatMap((wallet) => wallet.accounts)
            .find((account) => account.address === selectedAccount?.address);

          if (!walletAccount) {
            throw new Error("Selected account not found in wallets");
          }

          const signedWrap = await signTransaction({
            unsignedTransaction: unsignedWrap,
            transactionType: "TRANSACTION_TYPE_ETHEREUM",
            walletAccount,
          });

          const prefixedWrap = signedWrap.startsWith("0x") ? signedWrap : `0x${signedWrap}`;

          const wrapTx = await publicClient.sendRawTransaction({
            serializedTransaction: prefixedWrap as Hex,
          });

          console.log('Wrap transaction sent:', wrapTx);

          await publicClient.waitForTransactionReceipt({
            hash: wrapTx,
            timeout: 60000,
          });

          console.log('Wrap confirmed! Now swapping WMON → Token...');
        }

        // Get the actual token address for swap (WMON for native MON)
        // Pass currentNetwork to ensure correct WMON address is used
        const swapTokenInAddress = getSwapAddress(params.tokenIn, currentNetwork) as Address;
        const swapTokenOutAddress = getSwapAddress(params.tokenOut, currentNetwork) as Address;
        console.log(`[Swap] Using swap addresses on ${currentNetwork}:`, { swapTokenInAddress, swapTokenOutAddress });

        // Step 2: Check if token is approved to aggregator
        const aggregatorAllowance = await publicClient.readContract({
          address: swapTokenInAddress,
          abi: erc20Abi,
          functionName: 'allowance',
          args: [userAddress, aggregatorAddress],
        });

        console.log('Aggregator allowance:', aggregatorAllowance.toString());

        // If not approved, approve exact amount needed (security: no unlimited approval)
        if (aggregatorAllowance < params.amountIn) {
          console.log('Approving token to aggregator with exact amount...');

          const approveData = encodeFunctionData({
            abi: erc20Abi,
            functionName: 'approve',
            args: [aggregatorAddress, params.amountIn],
          });

          // Prepare approval transaction (use swapTokenInAddress for WMON when MON)
          const approvalRequest = await walletClient.prepareTransactionRequest({
            to: swapTokenInAddress,
            data: approveData,
          });

          // Serialize unsigned approval transaction
          const unsignedApproval = serializeTransaction({
            chainId: networkConfig.viemChain.id,
            gas: approvalRequest.gas,
            maxFeePerGas: approvalRequest.maxFeePerGas,
            maxPriorityFeePerGas: approvalRequest.maxPriorityFeePerGas,
            nonce: approvalRequest.nonce,
            to: approvalRequest.to,
            data: approveData,
          });

          // Find wallet account from wallets array
          const walletAccount = wallets
            .flatMap((wallet) => wallet.accounts)
            .find((account) => account.address === selectedAccount?.address);

          if (!walletAccount) {
            throw new Error("Selected account not found in wallets");
          }

          // Sign approval with Turnkey
          const signedApproval = await signTransaction({
            unsignedTransaction: unsignedApproval,
            transactionType: "TRANSACTION_TYPE_ETHEREUM",
            walletAccount,
          });

          // Add 0x prefix if needed
          const prefixedApproval = signedApproval.startsWith("0x")
            ? signedApproval
            : `0x${signedApproval}`;

          // Send raw approval transaction
          const approveTx = await publicClient.sendRawTransaction({
            serializedTransaction: prefixedApproval as Hex,
          });

          console.log('Approval transaction sent:', approveTx);

          // Wait for approval confirmation
          await publicClient.waitForTransactionReceipt({
            hash: approveTx,
            timeout: 60000, // 1 minute timeout
          });

          console.log('Approval confirmed - ready to swap!');
        }

        // Step 3: Prepare swap parameters
        const deadline = params.deadline || Math.floor(Date.now() / 1000) + 1200; // 20 minutes default

        console.log('Executing swap with params:', {
          tokenIn: swapTokenInAddress,
          tokenOut: swapTokenOutAddress,
          amountIn: params.amountIn,
          amountOutMin: params.amountOutMin,
          deadline: BigInt(deadline),
        });

        // Step 4: Encode swap function data using swapWithBestRoute
        // Use swapTokenInAddress/swapTokenOutAddress (WMON for native MON)
        const swapData = encodeFunctionData({
          abi: AGGREGATOR_ABI,
          functionName: 'swapWithBestRoute',
          args: [
            swapTokenInAddress,
            swapTokenOutAddress,
            params.amountIn,
            params.amountOutMin,
            BigInt(deadline),
          ],
        });

        // Step 5: Prepare swap transaction
        const swapRequest = await walletClient.prepareTransactionRequest({
          to: aggregatorAddress,
          data: swapData,
        });

        // Step 6: Serialize unsigned swap transaction
        const unsignedSwap = serializeTransaction({
          chainId: networkConfig.viemChain.id,
          gas: swapRequest.gas,
          maxFeePerGas: swapRequest.maxFeePerGas,
          maxPriorityFeePerGas: swapRequest.maxPriorityFeePerGas,
          nonce: swapRequest.nonce,
          to: swapRequest.to,
          data: swapData,
        });

        // Find wallet account again (should be same as before)
        const walletAccount = wallets
          .flatMap((wallet) => wallet.accounts)
          .find((account) => account.address === selectedAccount?.address);

        if (!walletAccount) {
          throw new Error("Selected account not found in wallets");
        }

        // Step 7: Sign swap with Turnkey
        const signedSwap = await signTransaction({
          unsignedTransaction: unsignedSwap,
          transactionType: "TRANSACTION_TYPE_ETHEREUM",
          walletAccount,
        });

        // Add 0x prefix if needed
        const prefixedSwap = signedSwap.startsWith("0x")
          ? signedSwap
          : `0x${signedSwap}`;

        // Step 8: Send raw swap transaction
        const swapTx = await publicClient.sendRawTransaction({
          serializedTransaction: prefixedSwap as Hex,
        });

        console.log('Swap transaction sent:', swapTx);

        // Wait for transaction confirmation
        const receipt = await publicClient.waitForTransactionReceipt({
          hash: swapTx,
          timeout: 60000, // 1 minute timeout
        });

        console.log('Swap confirmed! Receipt:', receipt);

        // Parse logs to get amountOut and priceImpactBPS from SwapExecuted event
        // For now, we'll return success without parsing (can be enhanced later)
        const result: AggregatorSwapResult = {
          success: true,
          txHash: swapTx,
          // amountOut and priceImpactBPS can be parsed from logs if needed
        };

        setLastResult(result);
        return result;
      } catch (error: any) {
        console.error('Aggregator swap failed:', error);

        let errorMessage = 'Unknown error occurred';

        if (error.message?.includes('insufficient funds')) {
          errorMessage = 'Insufficient funds for gas fees';
        } else if (error.message?.includes('Insufficient')) {
          errorMessage = error.message;
        } else if (error.message?.includes('execution reverted')) {
          errorMessage = 'Transaction reverted. Check slippage settings or token liquidity';
        } else if (error.message?.includes('User rejected')) {
          errorMessage = 'Transaction rejected by user';
        } else if (error.message) {
          errorMessage = error.message;
        }

        const result: AggregatorSwapResult = {
          success: false,
          error: errorMessage,
        };

        setLastResult(result);
        return result;
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, selectedAccount?.address, httpClient, signTransaction, wallets, publicClient]
  );

  return {
    executeSwap,
    isLoading,
    lastResult,
    isConnected: isAuthenticated,
  };
};
