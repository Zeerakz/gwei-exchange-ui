/**
 * Smart Contract Interaction Types
 * Centralized types for contract interactions and execution
 */

import type { Address, Abi } from "viem"

/**
 * Smart contract function metadata
 */
export interface ContractFunction {
  name: string
  inputs: {
    name: string
    type: string
    value?: unknown
  }[]
  outputs?: {
    name: string
    type: string
  }[]
  stateMutability: "pure" | "view" | "nonpayable" | "payable"
}

/**
 * Parameters for executing a contract function
 */
export interface ExecuteContractParams {
  functionName: string
  args?: unknown[]
  value?: bigint
  gasLimit?: bigint
}

/**
 * Result of contract execution
 */
export interface ContractResult<T = unknown> {
  success: boolean
  data?: T
  hash?: string
  error?: string
  receipt?: unknown
}

/**
 * Smart contract configuration
 */
export interface SmartContractConfig {
  address: Address
  abi: Abi
  chainId?: number
}

/**
 * Bundled contract call for batch execution
 */
export interface BundledCall {
  target: Address
  callData: `0x${string}`
  value?: bigint
}

/**
 * Batch call result
 */
export interface BatchCallResult {
  success: boolean
  results: ContractResult[]
  hash?: string
  error?: string
}
