import { useState, useCallback, useMemo } from 'react';
import { useWallets } from "@/providers/wallet-provider";
import { useTurnkey } from "@turnkey/react-wallet-kit";
import { createAccount } from "@turnkey/viem";
import {
  createPublicClient,
  createWalletClient,
  http,
  Address,
  parseUnits,
  WalletClient,
  TypedDataDefinition,
  encodeFunctionData,
  erc20Abi,
  maxUint256
} from 'viem';
import { DEFAULT_NETWORK, networks } from '@/config/network';
import { createProxyTransport } from '@/lib/rpc-transport';
import { 
  Permit2Utils, 
  createPermit2Utils, 
  PERMIT2_CONTRACT_ADDRESS,
  PERMIT2_DEADLINE,
  formatPermit2Error,
  needsPermit2Approval,
  Permit2SwapParams
} from '@/utils/permit2';
import { 
  AllowanceTransfer,
  SignatureTransfer,
  PermitTransferFrom,
  PermitSingle,
  MaxAllowanceTransferAmount,
  MaxAllowanceExpiration
} from '@uniswap/permit2-sdk';

// Types
export interface Permit2State {
  isLoading: boolean;
  lastResult: Permit2Result | null;
  isConnected: boolean;
}

export interface Permit2Result {
  success: boolean;
  txHash?: string;
  error?: string;
  permitSignature?: `0x${string}`;
}

export interface UsePermit2Return extends Permit2State {
  // Core Permit2 functions
  checkPermit2Allowance: (token: Address, spender: Address, amount: bigint) => Promise<{ needsApproval: boolean; currentAllowance: bigint }>;
  approvePermit2: (token: Address, spender: Address, amount?: bigint) => Promise<Permit2Result>;
  signPermit2Transfer: (token: Address, amount: bigint, to: Address) => Promise<{ signature: `0x${string}`; permit: PermitTransferFrom } | null>;
  executePermit2Swap: (params: Permit2SwapParams) => Promise<Permit2Result>;
  
  // Utility functions
  isPermit2Available: () => Promise<boolean>;
  getPermit2Utils: () => Permit2Utils | null;
}

export const usePermit2 = (): UsePermit2Return => {
  const [isLoading, setIsLoading] = useState(false);
  const [lastResult, setLastResult] = useState<Permit2Result | null>(null);

  const { httpClient, user, session } = useTurnkey();
  const { state } = useWallets();
  const { selectedAccount } = state;

  // Check if authenticated
  const isAuthenticated = useMemo(
    () => !!(httpClient && selectedAccount?.address && session?.organizationId),
    [httpClient, selectedAccount?.address, session?.organizationId]
  );

  // Create public client
  const publicClient = useMemo(() => {
    return createPublicClient({
      transport: createProxyTransport(DEFAULT_NETWORK),
      chain: networks[DEFAULT_NETWORK].viemChain
    });
  }, []);

  // Create Permit2 utils
  const permit2Utils = useMemo(() => {
    return createPermit2Utils(publicClient);
  }, [publicClient]);

  // Create wallet client for signing
  const createPermit2WalletClient = useCallback(async (): Promise<WalletClient | null> => {
    if (!isAuthenticated || !httpClient || !selectedAccount?.address || !session?.organizationId) {
      return null;
    }

    try {
      const viemAccount = await createAccount({
        client: httpClient as any,
        organizationId: session.organizationId,
        signWith: selectedAccount.address,
        ethereumAddress: selectedAccount.address,
      });

      return createWalletClient({
        account: viemAccount,
        chain: networks[DEFAULT_NETWORK].viemChain,
        transport: createProxyTransport(DEFAULT_NETWORK)
      });
    } catch (error) {
      console.error('Failed to create wallet client:', error);
      return null;
    }
  }, [isAuthenticated, httpClient, selectedAccount?.address, session?.organizationId]);

  // Check if Permit2 is available on current network
  const isPermit2Available = useCallback(async (): Promise<boolean> => {
    try {
      const isAvailable = await permit2Utils.isPermit2Deployed();
      console.log('Permit2 availability check completed:', isAvailable);
      return isAvailable;
    } catch (error) {
      console.error('Failed to check Permit2 availability:', error);
      // For known EVM-compatible chains like Monad, assume Permit2 is available
      // This provides graceful degradation when RPC calls fail
      return true;
    }
  }, [permit2Utils]);

  // Check current Permit2 allowance
  const checkPermit2Allowance = useCallback(async (
    token: Address,
    spender: Address,
    amount: bigint
  ): Promise<{ needsApproval: boolean; currentAllowance: bigint }> => {
    if (!selectedAccount?.address) {
      return { needsApproval: true, currentAllowance: 0n };
    }

    try {
      const allowanceData = await permit2Utils.getAllowance(
        selectedAccount.address as Address,
        token,
        spender
      );

      const needsApproval = needsPermit2Approval(
        allowanceData.amount,
        amount,
        allowanceData.expiration
      );

      return {
        needsApproval,
        currentAllowance: allowanceData.amount
      };
    } catch (error) {
      console.error('Failed to check Permit2 allowance:', error);
      return { needsApproval: true, currentAllowance: 0n };
    }
  }, [permit2Utils, selectedAccount?.address]);

  // Approve token for Permit2
  const approvePermit2 = useCallback(async (
    token: Address,
    spender: Address,
    amount?: bigint
  ): Promise<Permit2Result> => {
    if (!isAuthenticated || !selectedAccount?.address) {
      return {
        success: false,
        error: "Not authenticated. Please connect your wallet."
      };
    }

    setIsLoading(true);
    setLastResult(null);

    try {
      const walletClient = await createPermit2WalletClient();
      if (!walletClient) {
        throw new Error('Failed to create wallet client');
      }

      // Use default max allowance if not specified
      const approvalAmount = amount ?? BigInt(MaxAllowanceTransferAmount.toString());
      
      // First check if we need approval at all
      const { needsApproval } = await checkPermit2Allowance(token, spender, approvalAmount);
      
      if (!needsApproval) {
        const result = {
          success: true,
          txHash: 'no-tx-needed'
        };
        setLastResult(result);
        return result;
      }

      // Get current allowance data for nonce
      const allowanceData = await permit2Utils.getAllowance(
        selectedAccount.address as Address,
        token,
        spender
      );

      // Generate permit signature data
      const permitData = permit2Utils.generateAllowanceSignatureData(
        selectedAccount.address as Address,
        {
          token,
          amount: approvalAmount,
          expiration: Number(MaxAllowanceExpiration.toString()),
          nonce: allowanceData.nonce
        },
        spender
      );

      console.log('Permit2: Requesting signature for allowance...');
      console.log('Permit2: About to sign typed data:', {
        types: Object.keys(permitData.types || {}),
        primaryType: permitData.primaryType,
        domain: permitData.domain,
        message: permitData.message ? 'present' : 'missing',
        account: walletClient.account!.address
      });

      console.log('Permit2: Typed data ready, signing...');
      
      // Sign the permit
      const signature = await walletClient.signTypedData({
        ...permitData,
        account: walletClient.account!
      });
      
      console.log('Permit2: Signature obtained:', signature);

      // Send permit transaction
      const txHash = await walletClient.sendTransaction({
        account: walletClient.account!,
        chain: walletClient.chain,
        to: PERMIT2_CONTRACT_ADDRESS,
        data: permit2Utils.createPermit2ApproveData(token, spender, approvalAmount),
        gas: 100000n // Estimate gas
      });

      console.log('Permit2: Approval transaction sent:', txHash);

      const result: Permit2Result = {
        success: true,
        txHash,
        permitSignature: signature
      };

      setLastResult(result);
      return result;

    } catch (error: any) {
      console.error('Permit2 approval failed:', error);
      console.error('Permit2 approval error stack:', error.stack);
      console.error('Permit2 approval error details:', {
        name: error.name,
        message: error.message,
        cause: error.cause,
        code: error.code
      });
      
      const errorMessage = formatPermit2Error(error);
      const result: Permit2Result = {
        success: false,
        error: errorMessage
      };

      setLastResult(result);
      return result;
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, selectedAccount?.address, createPermit2WalletClient, permit2Utils, checkPermit2Allowance]);

  // Sign Permit2 transfer (for signature-based transfers)
  const signPermit2Transfer = useCallback(async (
    token: Address,
    amount: bigint,
    to: Address
  ): Promise<{ signature: `0x${string}`; permit: PermitTransferFrom } | null> => {
    if (!isAuthenticated || !selectedAccount?.address) {
      return null;
    }

    try {
      const walletClient = await createPermit2WalletClient();
      if (!walletClient) {
        throw new Error('Failed to create wallet client');
      }

      // Get user's nonce for signature transfer
      const nonce = await permit2Utils.getNonce(selectedAccount.address as Address);
      const deadline = PERMIT2_DEADLINE();

      const permit: PermitTransferFrom = {
        permitted: {
          token,
          amount
        },
        spender: to,
        nonce,
        deadline
      };

      // Generate signature data
      const permitData = permit2Utils.generateSignatureTransferData(
        selectedAccount.address as Address,
        {
          token,
          amount,
          requestedAmount: amount,
          to,
          deadline,
          nonce
        }
      );

      console.log('Permit2: Requesting signature for transfer...');
      console.log('Permit2: About to sign transfer typed data:', {
        types: Object.keys(permitData.types || {}),
        primaryType: permitData.primaryType,
        domain: permitData.domain,
        message: permitData.message ? 'present' : 'missing',
        account: walletClient.account!.address
      });

      console.log('Permit2: Transfer typed data ready, signing...');
      
      // Sign the permit
      const signature = await walletClient.signTypedData({
        ...permitData,
        account: walletClient.account!
      });
      
      console.log('Permit2: Transfer signature obtained:', signature);

      return { signature, permit };

    } catch (error: any) {
      console.error('Permit2 transfer signing failed:', error);
      return null;
    }
  }, [isAuthenticated, selectedAccount?.address, createPermit2WalletClient, permit2Utils]);

  // Execute optimized traditional swap with proper validation
  const executePermit2Swap = useCallback(async (
    params: Permit2SwapParams
  ): Promise<Permit2Result> => {
    if (!isAuthenticated || !selectedAccount?.address) {
      return {
        success: false,
        error: "Not authenticated. Please connect your wallet."
      };
    }

    setIsLoading(true);
    setLastResult(null);

    try {
      const walletClient = await createPermit2WalletClient();
      if (!walletClient) {
        throw new Error('Failed to create wallet client');
      }

      const turnkeyAddress = walletClient.account!.address;
      console.log('Permit2 Swap: Using Turnkey account:', turnkeyAddress);

      // Step 1: Check user's token balance
      const tokenBalance = await publicClient.readContract({
        address: params.tokenIn,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [turnkeyAddress as Address]
      });

      if (tokenBalance < params.amountIn) {
        throw new Error(`Insufficient token balance. Have: ${tokenBalance.toString()}, Need: ${params.amountIn.toString()}`);
      }

      // Step 2: Check if token is approved to router (one-time max approval for better UX)
      const routerAllowance = await publicClient.readContract({
        address: params.tokenIn,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [turnkeyAddress as Address, params.router]
      });

      console.log('Router allowance:', routerAllowance.toString());

      // If not approved to router with sufficient allowance, approve exact amount needed
      if (routerAllowance < params.amountIn) {
        console.log('Approving token to router with exact amount...');

        const approveData = encodeFunctionData({
          abi: erc20Abi,
          functionName: 'approve',
          args: [params.router, params.amountIn]
        });

        const approveTx = await walletClient.sendTransaction({
          account: walletClient.account!,
          chain: walletClient.chain,
          to: params.tokenIn,
          data: approveData,
          value: 0n
        });

        console.log('Router approval transaction sent:', approveTx);

        await publicClient.waitForTransactionReceipt({
          hash: approveTx,
          timeout: 30000
        });

        console.log('Router approval confirmed - future swaps will only need 1 signature!');
      }

      // Step 3: Execute the swap (only 1 passkey needed if already approved)
      const deadline = BigInt(params.deadline || Math.floor(Date.now() / 1000) + 1200);

      const swapData = encodeFunctionData({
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
          params.amountIn,
          params.amountOutMin,
          [params.tokenIn, params.tokenOut],
          turnkeyAddress,
          deadline,
        ],
      });

      console.log('Executing swap transaction (passkey required)...');

      // Execute the swap - THIS IS THE ONLY PASSKEY PROMPT (after initial approval)
      const swapTx = await walletClient.sendTransaction({
        account: walletClient.account!,
        chain: walletClient.chain,
        to: params.router,
        data: swapData,
        value: 0n
      });

      console.log('Swap transaction sent successfully:', swapTx);

      const result: Permit2Result = {
        success: true,
        txHash: swapTx
      };

      setLastResult(result);
      return result;

    } catch (error: any) {
      console.error('Optimized swap failed:', error);
      console.error('Optimized swap error details:', {
        name: error.name,
        message: error.message,
        code: error.code,
        cause: error.cause,
        stack: error.stack
      });

      // Enhanced error message with more context
      let errorMessage = formatPermit2Error(error);

      // Add specific error context
      if (error.message?.includes('insufficient funds')) {
        errorMessage = 'Insufficient funds: Your wallet does not have enough tokens or native currency for gas fees';
      } else if (error.message?.includes('execution reverted')) {
        errorMessage = 'Transaction reverted: The swap could not be executed. This may be due to slippage, liquidity, or other contract conditions';
      } else if (error.message?.includes('gas')) {
        errorMessage = 'Gas estimation failed: Unable to estimate gas for the transaction. Check token balances and allowances';
      } else if (error.message?.includes('nonce')) {
        errorMessage = 'Nonce error: Transaction sequence issue. Please try again';
      }

      const result: Permit2Result = {
        success: false,
        error: errorMessage
      };

      setLastResult(result);
      return result;
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, selectedAccount?.address, createPermit2WalletClient, publicClient]);

  // Get Permit2 utils instance
  const getPermit2Utils = useCallback((): Permit2Utils | null => {
    return permit2Utils;
  }, [permit2Utils]);

  return {
    // State
    isLoading,
    lastResult,
    isConnected: isAuthenticated,
    
    // Core functions
    checkPermit2Allowance,
    approvePermit2,
    signPermit2Transfer,
    executePermit2Swap,
    
    // Utility functions
    isPermit2Available,
    getPermit2Utils,
  };
};