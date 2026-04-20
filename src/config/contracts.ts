import { Address } from 'viem'
import DexAggregatorABI from '@/ABI/DexAggregator.json'
import { NetworkKey } from './network'

/**
 * Smart Contract Addresses and ABIs
 *
 * Network-specific contract addresses for Monad Mainnet and Testnet
 */

// Contract addresses by network
export const CONTRACT_ADDRESSES = {
  'monad-mainnet': {
    dexAggregator: '0x5456d1698B36Ea93DFa19633b1163792581182D7' as Address,
    routerRegistry: '0xa0311A34717b8bAE513C7D574C832D3A8aed15fe' as Address,
  },
  'monad-testnet': {
    dexAggregator: '0xa6a76374ce82f437F3CA1CaFcC8566401dC966D5' as Address,
    routerRegistry: '0x0000000000000000000000000000000000000000' as Address, // Not deployed on testnet
  },
} as const

// Type for networks that have contract addresses
type SupportedContractNetwork = keyof typeof CONTRACT_ADDRESSES

/**
 * Get contract address for a specific network
 */
export function getContractAddress(
  contract: 'dexAggregator' | 'routerRegistry',
  network: NetworkKey
): Address {
  // Check if network has contract addresses, otherwise fallback to testnet
  if (network in CONTRACT_ADDRESSES) {
    return CONTRACT_ADDRESSES[network as SupportedContractNetwork][contract]
  }
  return CONTRACT_ADDRESSES['monad-testnet'][contract]
}

/**
 * Get DexAggregator address for a specific network
 */
export function getDexAggregatorAddress(network: NetworkKey): Address {
  return getContractAddress('dexAggregator', network)
}

/**
 * Get RouterRegistry address for a specific network
 */
export function getRouterRegistryAddress(network: NetworkKey): Address {
  return getContractAddress('routerRegistry', network)
}

// Legacy export for backward compatibility (defaults to testnet)
export const DEX_AGGREGATOR_ADDRESS: Address = CONTRACT_ADDRESSES['monad-testnet'].dexAggregator

export const CONTRACTS = {
  dexAggregator: {
    address: DEX_AGGREGATOR_ADDRESS,
    abi: DexAggregatorABI,
  },
} as const

/**
 * Get contracts config for a specific network
 */
export function getContractsForNetwork(network: NetworkKey) {
  return {
    dexAggregator: {
      address: getDexAggregatorAddress(network),
      abi: DexAggregatorABI,
    },
  }
}

export type ContractName = keyof typeof CONTRACTS
