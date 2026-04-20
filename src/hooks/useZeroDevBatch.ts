import { useState, useCallback, useMemo } from 'react';
import { useWallets } from "@/providers/wallet-provider";
import { useTurnkey } from "@turnkey/react-wallet-kit";
import { createKernelAccount, createKernelAccountClient, createZeroDevPaymasterClient } from "@zerodev/sdk";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { getEntryPoint, KERNEL_V3_1 } from "@zerodev/sdk/constants";
import { createPublicClient, http, encodeFunctionData, parseEther, Address, Hex, createWalletClient, custom, hexToSignature, signatureToHex } from "viem";
import { getUserOperationHash } from "viem/account-abstraction";
import { createAccount } from "@turnkey/viem";
import { DEFAULT_NETWORK, networks } from "@/config/network";
import { createProxyTransport } from "@/lib/rpc-transport";

// Types
export interface ZeroDevBatchCall {
  to: Address;
  data: Hex;
  value?: bigint;
}

export interface ZeroDevBatchResult {
  success: boolean;
  userOpHash?: string;
  txHash?: string;
  error?: string;
  receipt?: any;
}

export interface ZeroDevHookReturn {
  // State
  isLoading: boolean;
  lastResult: ZeroDevBatchResult | null;
  isConnected: boolean;
  smartAccountAddress?: Address;
  
  // Core functions
  executeBatch: (calls: ZeroDevBatchCall[]) => Promise<ZeroDevBatchResult>;
  approveAndSwap: (tokenAddress: Address, spenderAddress: Address, amount: bigint, swapCall: ZeroDevBatchCall) => Promise<ZeroDevBatchResult>;
  
  // Utility functions
  createERC20ApproveCall: (tokenAddress: Address, spenderAddress: Address, amount: bigint) => ZeroDevBatchCall;
  createSwapCall: (routerAddress: Address, functionName: string, args: any[], value?: bigint) => ZeroDevBatchCall;
  getSmartAccountAddress: () => Promise<Address | null>;
}

// Signature normalization helper
const normalizeSignature = (signature: string): `0x${string}` => {
  // Remove 0x prefix and ensure we have the right length
  const cleanSig = signature.replace('0x', '');
  
  if (cleanSig.length !== 130) {
    throw new Error(`Invalid signature length: expected 130, got ${cleanSig.length}`);
  }
  
  // Parse signature components
  const r = cleanSig.slice(0, 64);
  const s = cleanSig.slice(64, 128);
  let v = parseInt(cleanSig.slice(128, 130), 16);
  
  // Normalize v value for EIP-155
  if (v < 27) {
    v += 27;
  }
  
  // Reconstruct signature
  const normalizedSig = `0x${r}${s}${v.toString(16).padStart(2, '0')}`;
  console.log('ZeroDev: Signature normalized:', { original: signature, normalized: normalizedSig, v });
  
  return normalizedSig as `0x${string}`;
};

// ERC20 ABI for approve function
const ERC20_ABI = [
  {
    "inputs": [
      { "internalType": "address", "name": "spender", "type": "address" },
      { "internalType": "uint256", "name": "amount", "type": "uint256" }
    ],
    "name": "approve",
    "outputs": [{ "internalType": "bool", "name": "", "type": "bool" }],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const;

// Router ABI for swap functions
const ROUTER_ABI = [
  {
    "inputs": [
      { "internalType": "uint256", "name": "amountIn", "type": "uint256" },
      { "internalType": "uint256", "name": "amountOutMin", "type": "uint256" },
      { "internalType": "address[]", "name": "path", "type": "address[]" },
      { "internalType": "address", "name": "to", "type": "address" },
      { "internalType": "uint256", "name": "deadline", "type": "uint256" }
    ],
    "name": "swapExactTokensForTokens",
    "outputs": [{ "internalType": "uint256[]", "name": "amounts", "type": "uint256[]" }],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "uint256", "name": "amountOutMin", "type": "uint256" },
      { "internalType": "address[]", "name": "path", "type": "address[]" },
      { "internalType": "address", "name": "to", "type": "address" },
      { "internalType": "uint256", "name": "deadline", "type": "uint256" }
    ],
    "name": "swapExactETHForTokens",
    "outputs": [{ "internalType": "uint256[]", "name": "amounts", "type": "uint256[]" }],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "uint256", "name": "amountIn", "type": "uint256" },
      { "internalType": "uint256", "name": "amountOutMin", "type": "uint256" },
      { "internalType": "address[]", "name": "path", "type": "address[]" },
      { "internalType": "address", "name": "to", "type": "address" },
      { "internalType": "uint256", "name": "deadline", "type": "uint256" }
    ],
    "name": "swapExactTokensForETH",
    "outputs": [{ "internalType": "uint256[]", "name": "amounts", "type": "uint256[]" }],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const;

export const useZeroDevBatch = (): ZeroDevHookReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [lastResult, setLastResult] = useState<ZeroDevBatchResult | null>(null);

  const { httpClient } = useTurnkey();
  const { state } = useWallets();
  const { selectedAccount } = state;
  const { user, session } = useTurnkey();

  // Check if authenticated
  const isAuthenticated = useMemo(
    () => !!(httpClient && selectedAccount?.address && session?.organizationId),
    [httpClient, selectedAccount?.address, session?.organizationId]
  );

  // Create public client
  const publicClient = useMemo(() => {
    const client = createPublicClient({
      transport: createProxyTransport(DEFAULT_NETWORK),
      chain: networks[DEFAULT_NETWORK].viemChain
    });
    console.log('ZeroDev: Public client created for chain:', networks[DEFAULT_NETWORK].viemChain.name);
    return client;
  }, []);

  // Simplified - we'll use the kernel client's built-in bundler capabilities

  // Create kernel account and client
  const createKernelClient = useCallback(async () => {
    console.log('ZeroDev: Creating kernel client...');

    if (!isAuthenticated || !httpClient || !selectedAccount?.address || !session?.organizationId) {
      const errorMsg = `Not authenticated. isAuth: ${isAuthenticated}, hasClient: ${!!httpClient}, hasAccount: ${!!selectedAccount?.address}, hasOrg: ${!!session?.organizationId}`;
      console.error('ZeroDev: Authentication check failed:', errorMsg);
      throw new Error("Not authenticated. Please connect your wallet.");
    }

    console.log('ZeroDev: Selected account:', selectedAccount.address);
    console.log('ZeroDev: Organization ID:', session.organizationId);

    // Check if bundler URL is available for the current network
    const bundlerUrl = networks[DEFAULT_NETWORK].bundlerUrl;
    if (!bundlerUrl) {
      throw new Error(`Account Abstraction is not supported on ${networks[DEFAULT_NETWORK].displayName}. Please switch to Sepolia testnet.`);
    }

    console.log('ZeroDev: Using bundler URL:', bundlerUrl);
    console.log('ZeroDev: Using network:', networks[DEFAULT_NETWORK].displayName);
    console.log('ZeroDev: Chain ID:', networks[DEFAULT_NETWORK].viemChain.id);

    // Check if we're on a supported network
    if (networks[DEFAULT_NETWORK].viemChain.id === 10143) {
      console.warn('ZeroDev: Warning - Monad testnet may not fully support ERC-4337 Account Abstraction');
    }

    try {
      // Get entry point using ZeroDev constants
      const entryPoint = getEntryPoint("0.7");
      console.log('ZeroDev: Entry point:', entryPoint);
      
      // Validate EntryPoint compatibility
      const expectedEntryPointV07 = '0x0000000071727De22E5E9d8BAf0edAc6f37da032';
      if (entryPoint.address.toLowerCase() !== expectedEntryPointV07.toLowerCase()) {
        console.warn('ZeroDev: EntryPoint mismatch!');
        console.warn('- Expected (v0.7):', expectedEntryPointV07);
        console.warn('- Actual:', entryPoint.address);
        console.warn('- This may cause AA24 signature errors');
      } else {
        console.log('ZeroDev: ✅ EntryPoint v0.7 address is correct');
      }
      
      // CRITICAL FIX: Use official Turnkey viem integration instead of manual conversion
      // This properly handles UserOpHash signing for Account Abstraction
      console.log('ZeroDev: Creating Turnkey viem account for address:', selectedAccount.address);
      console.log('ZeroDev: Organization ID:', session.organizationId);
      
      const viemAccount = await createAccount({
        client: httpClient as any,
        organizationId: session.organizationId,
        signWith: selectedAccount.address,
        ethereumAddress: selectedAccount.address,
      });

      console.log('ZeroDev: ✅ Official Turnkey viem account created successfully');
      console.log('ZeroDev: Account address:', viemAccount.address);

      // Create ECDSA validator from viem account
      console.log('ZeroDev: Creating ECDSA validator...');
      console.log('ZeroDev: Validator config - signer address:', viemAccount.address);
      console.log('ZeroDev: Validator config - entry point:', entryPoint.address);
      console.log('ZeroDev: Validator config - kernel version:', KERNEL_V3_1);

      const ecdsaValidator = await signerToEcdsaValidator(publicClient, {
        signer: viemAccount,
        entryPoint: entryPoint,
        kernelVersion: KERNEL_V3_1,
      });
      
      console.log('ZeroDev: ECDSA validator created successfully');

      // Create kernel account with kernel version
      console.log('ZeroDev: Creating kernel account...');
      console.log('ZeroDev: Using entry point address:', entryPoint.address);
      console.log('ZeroDev: Using kernel version:', KERNEL_V3_1);
      
      let kernelAccount;
      try {
        // First, let's check if the entry point exists on this network
        const entryPointCode = await publicClient.getCode({ address: entryPoint.address });
        console.log('ZeroDev: Entry point code check:', entryPointCode ? 'Contract exists' : 'Contract not found');
        
        if (!entryPointCode || entryPointCode === '0x') {
          throw new Error(`ERC-4337 Entry Point contract not deployed on ${networks[DEFAULT_NETWORK].displayName} (chain ${networks[DEFAULT_NETWORK].viemChain.id}). Account Abstraction may not be supported on this network.`);
        }

        kernelAccount = await createKernelAccount(publicClient, {
          entryPoint,
          plugins: {
            sudo: ecdsaValidator,
          },
          kernelVersion: KERNEL_V3_1,
        });
        console.log('ZeroDev: Kernel account created successfully with address:', kernelAccount.address);
      } catch (kernelError) {
        console.error('ZeroDev: Failed to create kernel account:', kernelError);
        
        // Provide more specific error messages
        const errorMessage = kernelError instanceof Error ? kernelError.message : String(kernelError);
        if (errorMessage.includes('Entry Point contract not deployed')) {
          throw kernelError; // Re-throw the specific error we created
        }
        
        throw new Error(`Failed to create kernel account: ${errorMessage}. This may indicate that Account Abstraction is not properly supported on ${networks[DEFAULT_NETWORK].displayName}.`);
      }

      // Create kernel account client (without paymaster for now)
      console.log('ZeroDev: Creating kernel client...');
      let kernelClient;
      try {
        kernelClient = createKernelAccountClient({
          account: kernelAccount,
          chain: networks[DEFAULT_NETWORK].viemChain,
          bundlerTransport: http(bundlerUrl),
          // Note: Paymaster requires ZeroDev API key, omitting for now
          // Users will pay their own gas fees
        });
        console.log('ZeroDev: Kernel client created successfully');
      } catch (clientError) {
        console.error('ZeroDev: Failed to create kernel client:', clientError);
        const errorMessage = clientError instanceof Error ? clientError.message : String(clientError);
        throw new Error(`Failed to create kernel client: ${errorMessage}`);
      }

      return { kernelClient, kernelAccount };
    } catch (error) {
      console.error('Failed to create kernel client:', error);
      throw error;
    }
  }, [isAuthenticated, httpClient, selectedAccount?.address, session?.organizationId, publicClient]);

  // Create ERC20 approve call
  const createERC20ApproveCall = useCallback((
    tokenAddress: Address, 
    spenderAddress: Address, 
    amount: bigint
  ): ZeroDevBatchCall => {
    const data = encodeFunctionData({
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [spenderAddress, amount],
    });

    return {
      to: tokenAddress,
      data,
      value: 0n,
    };
  }, []);

  // Create swap call
  const createSwapCall = useCallback((
    routerAddress: Address, 
    functionName: string, 
    args: any[], 
    value: bigint = 0n
  ): ZeroDevBatchCall => {
    const data = encodeFunctionData({
      abi: ROUTER_ABI,
      functionName: functionName as any,
      args: args as any,
    });

    return {
      to: routerAddress,
      data,
      value,
    };
  }, []);

  // Execute batch transactions
  const executeBatch = useCallback(async (calls: ZeroDevBatchCall[]): Promise<ZeroDevBatchResult> => {
    if (!isAuthenticated) {
      return {
        success: false,
        error: "Not authenticated. Please connect your wallet.",
      };
    }

    setIsLoading(true);
    setLastResult(null);

    try {
      const { kernelClient, kernelAccount } = await createKernelClient();
      const entryPoint = getEntryPoint("0.7"); // Get entry point for debugging
      
      console.log('ZeroDev: Executing batch transactions:', calls.length);
      console.log('ZeroDev: Smart account address:', kernelAccount.address);
      console.log('ZeroDev: Batch calls:', calls);

      // Create UserOp first to debug
      const callData = await kernelAccount.encodeCalls(calls);
      console.log('ZeroDev: Generated callData:', callData);

      // Debug UserOp components before sending
      console.log('ZeroDev: UserOp Debug Info:');
      console.log('- Chain ID:', networks[DEFAULT_NETWORK].viemChain.id);
      console.log('- EntryPoint Address:', entryPoint.address);
      console.log('- EntryPoint Version:', entryPoint.version);
      console.log('- Kernel Version:', KERNEL_V3_1);
      console.log('- Smart Account:', kernelAccount.address);
      
      // Send batch user operation with enhanced error handling
      let userOpHash: string;
      try {
        userOpHash = await kernelClient.sendUserOperation({
          callData,
        });
        console.log('ZeroDev: UserOp submitted successfully with hash:', userOpHash);
      } catch (userOpError: any) {
        console.error('ZeroDev: UserOp submission failed:', userOpError);
        
        // Enhanced error analysis based on ZeroDev debugging guide
        if (userOpError.message?.includes('AA24')) {
          console.error('ZeroDev: AA24 Debug Analysis:');
          console.error('- Error Type: Signature validation failed');
          console.error('- Possible causes:');
          console.error('  1. Incorrect UserOpHash computation');
          console.error('  2. Wrong chain ID or EntryPoint address');
          console.error('  3. Signature format incompatibility');
          console.error('  4. Smart account signature verification mismatch');
          console.error('- Current chain ID:', networks[DEFAULT_NETWORK].viemChain.id);
          console.error('- Current EntryPoint:', entryPoint.address);
          console.error('- Expected EntryPoint for v0.7:', '0x0000000071727De22E5E9d8BAf0edAc6f37da032');
          console.error('- Signer Address (EOA):', selectedAccount?.address || 'null');
          console.error('- Smart Account Address:', kernelAccount.address);
        }
        
        throw userOpError;
      }

      console.log('ZeroDev: UserOp hash:', userOpHash);

      // For now, we'll return success with the userOpHash
      // In production, you'd want to wait for the actual transaction receipt

      console.log('ZeroDev: UserOp submitted successfully');

      const result: ZeroDevBatchResult = {
        success: true,
        userOpHash,
        txHash: userOpHash, // Using userOpHash as txHash for now
      };

      setLastResult(result);
      return result;

    } catch (error: any) {
      console.error('ZeroDev batch execution failed:', error);
      
      let errorMessage = 'Batch transaction failed';
      if (error instanceof Error) {
        errorMessage = error.message;
        
        if (error.message.includes('user rejected')) {
          errorMessage = 'Transaction was rejected by user';
        } else if (error.message.includes('insufficient funds')) {
          errorMessage = 'Insufficient funds for transaction';
        } else if (error.message.includes('TRANSFER_FROM_FAILED')) {
          errorMessage = 'Token transfer failed. This usually means: 1) Smart account has insufficient token balance, 2) Token approval failed, or 3) Token contract issue. Note: Tokens must be in the smart account, not your EOA wallet.';
        }
      }

      const result: ZeroDevBatchResult = {
        success: false,
        error: errorMessage,
      };

      setLastResult(result);
      return result;
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, createKernelClient]);

  // Approve and swap in one batch
  const approveAndSwap = useCallback(async (
    tokenAddress: Address,
    spenderAddress: Address, 
    amount: bigint,
    swapCall: ZeroDevBatchCall
  ): Promise<ZeroDevBatchResult> => {
    const approveCall = createERC20ApproveCall(tokenAddress, spenderAddress, amount);
    
    const batchCalls = [approveCall, swapCall];
    
    console.log('ZeroDev: Executing approve + swap batch');
    return executeBatch(batchCalls);
  }, [createERC20ApproveCall, executeBatch]);

  // Get smart account address - calculated when needed
  const getSmartAccountAddress = useCallback(async (): Promise<Address | null> => {
    if (!isAuthenticated) return null;
    
    try {
      const { kernelAccount } = await createKernelClient();
      return kernelAccount.address;
    } catch (error) {
      console.error('Failed to get smart account address:', error);
      return null;
    }
  }, [isAuthenticated, createKernelClient, selectedAccount?.address]);

  // Smart account address - will be populated after creating the kernel account
  const smartAccountAddress = useMemo(() => {
    // This will be available after the first createKernelClient call
    return undefined;
  }, []);

  return {
    // State
    isLoading,
    lastResult,
    isConnected: isAuthenticated,
    smartAccountAddress,
    
    // Core functions
    executeBatch,
    approveAndSwap,
    
    // Utility functions
    createERC20ApproveCall,
    createSwapCall,
    getSmartAccountAddress,
  };
};