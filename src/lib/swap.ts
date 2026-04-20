import { Address, encodeFunctionData } from 'viem';
import { getTurnkeyWalletClient } from './web3';
import { networks, DEFAULT_NETWORK } from '@/config/network';
import { TurnkeyBrowserClient } from '@turnkey/sdk-browser';
import { TurnkeyServerClient } from '@turnkey/sdk-server';

// Router ABI - matches Uniswap V2 style router
export const ROUTER_ABI = [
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

export const ROUTER_ADDRESS = '0xc80585f78A6e44fb46e1445006f820448840386e' as const;

// Get network configuration
const networkConfig = networks[DEFAULT_NETWORK];

export interface SwapConfig {
  amountIn: bigint;
  amountOutMin: bigint;
  path: readonly Address[];
  to: Address;
  deadline?: bigint;
  slippageTolerance?: number; // in basis points (100 = 1%)
}

export interface SwapResult {
  success: boolean;
  txHash?: string;
  error?: string;
}

/**
 * Execute a swap transaction using Turnkey wallet
 */
export async function executeSwapTransaction(
  turnkeyClient: TurnkeyBrowserClient | TurnkeyServerClient,
  signerAddress: string,
  config: SwapConfig
): Promise<SwapResult> {
  try {
    const { amountIn, amountOutMin, path, to, deadline } = config;
    
    // Validate inputs
    if (!path.length || path.length < 2) {
      throw new Error('Invalid swap path - must have at least 2 tokens');
    }
    
    if (amountIn <= 0n) {
      throw new Error('Amount in must be greater than 0');
    }
    
    if (amountOutMin < 0n) {
      throw new Error('Amount out min cannot be negative');
    }

    // Get Turnkey wallet client
    const walletClient = await getTurnkeyWalletClient(turnkeyClient, signerAddress);
    
    // Set deadline (default to 20 minutes from now)
    const swapDeadline = deadline || BigInt(Math.floor(Date.now() / 1000) + 60 * 20);
    
    // Determine swap type and prepare parameters
    const fromToken = path[0];
    const toToken = path[path.length - 1];
    
    // Check if this is a native token swap (ETH/MON/etc.)
    const isNativeIn = fromToken.toLowerCase().includes('eth') || fromToken.toLowerCase().includes('mon');
    // const isNativeIn = true;
    const isNativeOut = toToken.toLowerCase().includes('eth') || toToken.toLowerCase().includes('mon');
    
    let functionName: 'swapExactETHForTokens' | 'swapExactTokensForTokens' | 'swapExactTokensForETH';
    let functionArgs:
      | [bigint, bigint, readonly Address[], Address, bigint]
      | [bigint, readonly Address[], Address, bigint];

    let txValue = 0n;

    if (isNativeIn) {
      // Native token -> ERC20 token
      functionName = 'swapExactETHForTokens';
      functionArgs = [amountOutMin, path, to, swapDeadline];
      txValue = amountIn;
    } else if (isNativeOut) {
      // ERC20 token -> Native token
      functionName = 'swapExactTokensForETH';
      functionArgs = [amountIn, amountOutMin, path, to, swapDeadline];
    } else {
      // ERC20 token -> ERC20 token
      functionName = 'swapExactTokensForTokens';
      functionArgs = [amountIn, amountOutMin, path, to, swapDeadline];
    }

    console.log('Preparing swap transaction:', {
      functionName,
      args: functionArgs.map((arg, i) => ({
        index: i,
        value: typeof arg === 'bigint' ? arg.toString() : arg
      })),
      value: txValue.toString(),
      router: ROUTER_ADDRESS,
      chainId: networkConfig.chain.id
    });

    // Encode the function call
    const functionData = encodeFunctionData({
      abi: ROUTER_ABI,
      functionName,
      args: functionArgs ,
    });

    // Prepare the transaction  
    const transaction = {
      to: ROUTER_ADDRESS,
      data: functionData,
      value: txValue,
      chainId: networkConfig.chain.id,
    };

    console.log('Sending swap transaction:', {
      to: transaction.to,
      value: transaction.value.toString(),
      chainId: transaction.chainId,
      dataLength: transaction.data.length
    });

    // Send the transaction
    const txHash = await walletClient.sendTransaction(transaction);

    console.log('Swap transaction sent successfully:', txHash);
    
    return {
      success: true,
      txHash: txHash
    };

  } catch (error: any) {
    console.error('Swap transaction failed:', error);
    
    return {
      success: false,
      error: error?.message || 'Failed to execute swap transaction'
    };
  }
}

/**
 * Helper function to calculate minimum output with slippage
 */
export function calculateMinimumOutput(
  expectedOutput: bigint,
  slippageTolerancePercent: number = 0.5
): bigint {
  const slippageBps = Math.floor(slippageTolerancePercent * 100); // Convert to basis points
  const slippageMultiplier = 10000n - BigInt(slippageBps);
  return (expectedOutput * slippageMultiplier) / 10000n;
}

/**
 * Helper function to parse token amount with proper decimals
 */
export function parseTokenAmount(amount: string, decimals: number): bigint {
  try {
    // Handle edge cases
    if (!amount || amount === '0') return 0n;
    
    const cleanAmount = amount.trim();
    const [whole = '0', fraction = ''] = cleanAmount.split('.');
    
    // Pad or truncate fraction to match decimals
    const paddedFraction = fraction.padEnd(decimals, '0').slice(0, decimals);
    
    // Combine and convert to BigInt
    const combined = whole + paddedFraction;
    return BigInt(combined);
    
  } catch (error) {
    console.error('Error parsing token amount:', { amount, decimals, error });
    throw new Error(`Invalid amount format: ${amount}`);
  }
}
