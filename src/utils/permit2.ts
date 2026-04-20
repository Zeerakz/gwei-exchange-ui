import { 
  AllowanceTransfer, 
  PERMIT2_ADDRESS, 
  PermitTransferFrom, 
  SignatureTransfer,
  PermitSingle,
  PermitBatch,
  AllowanceProvider,
  MaxAllowanceTransferAmount,
  MaxAllowanceExpiration
} from '@uniswap/permit2-sdk';
import { Address, TypedDataDefinition, WalletClient, PublicClient, encodeFunctionData, parseUnits } from 'viem';
import { DEFAULT_NETWORK, networks } from '@/config/network';
import { convertPermit2ToViemTypedData, validateViemTypedData } from './permit2-compat';

// Permit2 constants
export const PERMIT2_CONTRACT_ADDRESS = PERMIT2_ADDRESS;

// Standard deadline (30 minutes from now)
export const PERMIT2_DEADLINE = () => Math.floor(Date.now() / 1000) + 30 * 60;

// Types for Permit2 operations
export interface Permit2AllowanceData {
  token: Address;
  amount: bigint;
  expiration: number;
  nonce: number;
}

export interface Permit2SignatureData {
  token: Address;
  amount: bigint;
  requestedAmount: bigint;
  to: Address;
  deadline: number;
  nonce: bigint;
}

export interface Permit2SwapParams {
  tokenIn: Address;
  tokenOut: Address;
  amountIn: bigint;
  amountOutMin: bigint;
  recipient: Address;
  router: Address;
  deadline?: number;
}

// Permit2 utilities class
export class Permit2Utils {
  private publicClient: PublicClient;
  private chainId: number;

  constructor(publicClient: PublicClient) {
    this.publicClient = publicClient;
    this.chainId = networks[DEFAULT_NETWORK].viemChain.id;
  }

  /**
   * Get current allowance for a token via Permit2
   */
  async getAllowance(
    owner: Address,
    token: Address,
    spender: Address
  ): Promise<{ amount: bigint; expiration: number; nonce: number }> {
    try {
      const result = await this.publicClient.readContract({
        address: PERMIT2_CONTRACT_ADDRESS,
        abi: [
          {
            inputs: [
              { internalType: "address", name: "owner", type: "address" },
              { internalType: "address", name: "token", type: "address" },
              { internalType: "address", name: "spender", type: "address" }
            ],
            name: "allowance",
            outputs: [
              { internalType: "uint160", name: "amount", type: "uint160" },
              { internalType: "uint48", name: "expiration", type: "uint48" },
              { internalType: "uint48", name: "nonce", type: "uint48" }
            ],
            stateMutability: "view",
            type: "function"
          }
        ],
        functionName: 'allowance',
        args: [owner, token, spender]
      }) as [bigint, number, number];

      return {
        amount: result[0],
        expiration: result[1],
        nonce: result[2]
      };
    } catch (error) {
      console.error('Failed to get Permit2 allowance:', error);
      return { amount: 0n, expiration: 0, nonce: 0 };
    }
  }

  /**
   * Generate Permit2 allowance signature data for EIP-712 signing
   */
  generateAllowanceSignatureData(
    owner: Address,
    permitData: Permit2AllowanceData,
    spender: Address
  ): TypedDataDefinition {
    const permit: PermitSingle = {
      details: {
        token: permitData.token,
        amount: permitData.amount,
        expiration: permitData.expiration,
        nonce: permitData.nonce
      },
      spender: spender,
      sigDeadline: PERMIT2_DEADLINE()
    };

    console.log('Permit2Utils: Generating allowance signature data for permit:', permit);
    
    const permitData2 = AllowanceTransfer.getPermitData(permit, PERMIT2_CONTRACT_ADDRESS, this.chainId);
    console.log('Permit2Utils: Raw permit data from SDK:', permitData2);

    // Convert to viem-compatible format using compatibility layer
    const viemCompatibleData = convertPermit2ToViemTypedData(permitData2);
    
    // Validate the result
    validateViemTypedData(viemCompatibleData);
    
    return viemCompatibleData;
  }

  /**
   * Generate Permit2 signature transfer data for EIP-712 signing
   */
  generateSignatureTransferData(
    owner: Address,
    permitData: Permit2SignatureData
  ): TypedDataDefinition {
    const permit: PermitTransferFrom = {
      permitted: {
        token: permitData.token,
        amount: permitData.amount
      },
      spender: permitData.to,
      nonce: permitData.nonce,
      deadline: permitData.deadline
    };

    console.log('Permit2Utils: Generating signature transfer data for permit:', permit);
    
    const permitData2 = SignatureTransfer.getPermitData(permit, PERMIT2_CONTRACT_ADDRESS, this.chainId);
    console.log('Permit2Utils: Raw signature transfer data from SDK:', permitData2);

    // Convert to viem-compatible format using compatibility layer
    const viemCompatibleData = convertPermit2ToViemTypedData(permitData2);
    
    // Validate the result
    validateViemTypedData(viemCompatibleData);
    
    return viemCompatibleData;
  }

  /**
   * Create Permit2 approve transaction data
   */
  createPermit2ApproveData(
    token: Address,
    spender: Address,
    amount?: bigint,
    expiration?: number
  ) {
    return encodeFunctionData({
      abi: [
        {
          inputs: [
            { internalType: "address", name: "token", type: "address" },
            { internalType: "address", name: "spender", type: "address" },
            { internalType: "uint160", name: "amount", type: "uint160" },
            { internalType: "uint48", name: "expiration", type: "uint48" }
          ],
          name: "approve",
          outputs: [],
          stateMutability: "nonpayable",
          type: "function"
        }
      ],
      functionName: 'approve',
      args: [
        token, 
        spender, 
        amount ?? BigInt(MaxAllowanceTransferAmount.toString()), 
        expiration ?? Number(MaxAllowanceExpiration.toString())
      ]
    });
  }

  /**
   * Create Permit2 transfer from transaction data
   */
  createPermit2TransferFromData(
    from: Address,
    to: Address,
    amount: bigint,
    token: Address
  ) {
    return encodeFunctionData({
      abi: [
        {
          inputs: [
            { internalType: "address", name: "from", type: "address" },
            { internalType: "address", name: "to", type: "address" },
            { internalType: "uint160", name: "amount", type: "uint160" },
            { internalType: "address", name: "token", type: "address" }
          ],
          name: "transferFrom",
          outputs: [],
          stateMutability: "nonpayable",
          type: "function"
        }
      ],
      functionName: 'transferFrom',
      args: [from, to, amount, token]
    });
  }

  /**
   * Create Permit2 signature-based transfer data
   */
  createPermitTransferFromData(
    permit: PermitTransferFrom,
    transferDetails: { to: Address; requestedAmount: bigint },
    signature: `0x${string}`
  ) {
    return encodeFunctionData({
      abi: [
        {
          inputs: [
            {
              components: [
                {
                  components: [
                    { internalType: "address", name: "token", type: "address" },
                    { internalType: "uint256", name: "amount", type: "uint256" }
                  ],
                  internalType: "struct ISignatureTransfer.TokenPermissions",
                  name: "permitted",
                  type: "tuple"
                },
                { internalType: "uint256", name: "nonce", type: "uint256" },
                { internalType: "uint256", name: "deadline", type: "uint256" }
              ],
              internalType: "struct ISignatureTransfer.PermitTransferFrom",
              name: "permit",
              type: "tuple"
            },
            {
              components: [
                { internalType: "address", name: "to", type: "address" },
                { internalType: "uint256", name: "requestedAmount", type: "uint256" }
              ],
              internalType: "struct ISignatureTransfer.SignatureTransferDetails",
              name: "transferDetails",
              type: "tuple"
            },
            { internalType: "bytes", name: "signature", type: "bytes" }
          ],
          name: "permitTransferFrom",
          outputs: [],
          stateMutability: "nonpayable",
          type: "function"
        }
      ],
      functionName: 'permitTransferFrom',
      args: [
        {
          permitted: {
            token: permit.permitted.token as `0x${string}`,
            amount: BigInt(permit.permitted.amount.toString())
          },
          nonce: BigInt(permit.nonce.toString()),
          deadline: BigInt(permit.deadline.toString())
        },
        {
          to: transferDetails.to,
          requestedAmount: BigInt(transferDetails.requestedAmount.toString())
        },
        signature
      ]
    });
  }

  /**
   * Check if Permit2 is deployed on current network
   */
  async isPermit2Deployed(): Promise<boolean> {
    try {
      const code = await this.publicClient.getCode({ address: PERMIT2_CONTRACT_ADDRESS });
      const isDeployed = code !== undefined && code !== '0x';
      console.log('Permit2 deployment check result:', { isDeployed, codeLength: code?.length });
      return isDeployed;
    } catch (error: any) {
      console.warn('Failed to check Permit2 deployment, assuming deployed for known networks:', error.message);
      
      // For known networks where Permit2 is deployed, assume it's available
      // Monad testnet is EVM compatible and has Permit2 deployed
      const knownPermit2Networks = [
        1,     // Ethereum Mainnet
        137,   // Polygon
        42161, // Arbitrum One
        10,    // Optimism
        8453,  // Base
        10143, // Monad Testnet
        // Add other known networks as needed
      ];
      
      const isKnownNetwork = knownPermit2Networks.includes(this.chainId);
      console.log(`Network ${this.chainId} ${isKnownNetwork ? 'is' : 'is not'} in known Permit2 networks list`);
      
      return isKnownNetwork;
    }
  }

  /**
   * Get user's nonce for signature-based transfers
   */
  async getNonce(owner: Address): Promise<bigint> {
    try {
      const nonce = await this.publicClient.readContract({
        address: PERMIT2_CONTRACT_ADDRESS,
        abi: [
          {
            inputs: [{ internalType: "address", name: "owner", type: "address" }],
            name: "nonces",
            outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
            stateMutability: "view",
            type: "function"
          }
        ],
        functionName: 'nonces',
        args: [owner]
      });
      return nonce as bigint;
    } catch (error) {
      console.error('Failed to get Permit2 nonce:', error);
      return 0n;
    }
  }
}

/**
 * Helper function to create Permit2 utils instance
 */
export function createPermit2Utils(publicClient: PublicClient): Permit2Utils {
  return new Permit2Utils(publicClient);
}

/**
 * Check if an amount needs approval for Permit2
 */
export function needsPermit2Approval(
  currentAllowance: bigint,
  requiredAmount: bigint,
  expiration: number
): boolean {
  const now = Math.floor(Date.now() / 1000);
  return currentAllowance < requiredAmount || expiration <= now;
}

/**
 * Format Permit2 error messages for user display
 */
export function formatPermit2Error(error: any): string {
  const errorMessage = error?.message || error?.toString() || 'Unknown error';
  
  // EIP-712 TypedData errors
  if (errorMessage.includes('Invalid primary type')) {
    return 'EIP-712 signature data malformed. The Permit2 SDK may be incompatible with this viem version.';
  }
  if (errorMessage.includes('Missing primaryType')) {
    return 'EIP-712 signature data missing primary type. Please check Permit2 SDK compatibility.';
  }
  if (errorMessage.includes('Missing types') || errorMessage.includes('Missing domain') || errorMessage.includes('Missing message')) {
    return 'EIP-712 signature data incomplete. Please check Permit2 SDK setup.';
  }
  
  // Permit2 specific errors
  if (errorMessage.includes('PERMIT_DEADLINE_EXPIRED')) {
    return 'Permit signature has expired. Please try again.';
  }
  if (errorMessage.includes('INVALID_SIGNATURE')) {
    return 'Invalid permit signature. Please sign the transaction again.';
  }
  if (errorMessage.includes('INSUFFICIENT_ALLOWANCE')) {
    return 'Insufficient Permit2 allowance. Please approve the token first.';
  }
  if (errorMessage.includes('PERMIT_TRANSFER_FROM_FAILED')) {
    return 'Permit2 transfer failed. Please check your token balance.';
  }
  
  // Network and contract errors
  if (errorMessage.includes('Permit2 is not deployed')) {
    return 'Permit2 is not available on this network. Please switch to a supported network.';
  }
  
  return `Permit2 operation failed: ${errorMessage}`;
}