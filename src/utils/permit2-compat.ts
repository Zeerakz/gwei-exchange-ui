/**
 * Compatibility layer between Permit2 SDK and viem for EIP-712 TypedData
 * This addresses the differences in TypedData structure expectations
 */

import { TypedDataDefinition } from 'viem';

/**
 * Convert Permit2 SDK TypedData to viem-compatible format
 */
export function convertPermit2ToViemTypedData(permit2Data: any): TypedDataDefinition {
  console.log('Converting Permit2 data to viem format:', permit2Data);
  
  // Handle different possible structures from Permit2 SDK
  let types = permit2Data.types;
  let primaryType = permit2Data.primaryType;
  let domain = permit2Data.domain;
  let message = permit2Data.values || permit2Data.message;

  // Validate required fields
  if (!types) {
    console.error('Missing types in permit2Data:', permit2Data);
    throw new Error('Permit2 data missing types field');
  }
  
  // If primaryType is missing, try to infer it from the types structure
  if (!primaryType) {
    console.warn('Missing primaryType in permit2Data, attempting to infer...');
    console.log('Available types:', Object.keys(types));
    
    // Common Permit2 primary types to look for
    const commonPrimaryTypes = [
      'PermitSingle',
      'PermitBatch', 
      'PermitTransferFrom',
      'PermitBatchTransferFrom'
    ];
    
    // Find the first matching primary type
    primaryType = commonPrimaryTypes.find(type => types[type]);
    
    if (!primaryType) {
      // If no common types found, exclude EIP712Domain and use the first available type
      const availableTypes = Object.keys(types).filter(type => type !== 'EIP712Domain');
      primaryType = availableTypes[0];
    }
    
    if (!primaryType) {
      console.error('Cannot determine primaryType from types:', types);
      throw new Error('Permit2 data missing primaryType field and cannot infer from types');
    }
    
    console.log('Inferred primaryType:', primaryType);
  }
  
  if (!domain) {
    console.error('Missing domain in permit2Data:', permit2Data);
    throw new Error('Permit2 data missing domain field');
  }
  
  if (!message) {
    console.error('Missing message/values in permit2Data:', permit2Data);
    throw new Error('Permit2 data missing message/values field');
  }

  // Convert types to viem format (ensure readonly arrays)
  const viemTypes: Record<string, readonly any[]> = {};
  for (const [key, value] of Object.entries(types)) {
    if (Array.isArray(value)) {
      viemTypes[key] = value as readonly any[];
    } else {
      console.warn(`Type ${key} is not an array:`, value);
      viemTypes[key] = [] as readonly any[];
    }
  }

  const result: TypedDataDefinition = {
    types: viemTypes as any,
    primaryType: primaryType as string,
    domain: domain as any,
    message: message as any
  };

  console.log('Converted to viem format:', result);
  
  return result;
}

/**
 * Validate TypedData structure for viem compatibility
 */
export function validateViemTypedData(typedData: TypedDataDefinition): void {
  if (!typedData.types) {
    throw new Error('TypedData validation failed: missing types');
  }
  
  if (!typedData.primaryType) {
    throw new Error('TypedData validation failed: missing primaryType');
  }
  
  if (!typedData.domain) {
    throw new Error('TypedData validation failed: missing domain');
  }
  
  if (!typedData.message) {
    throw new Error('TypedData validation failed: missing message');
  }

  // Check if primaryType exists in types
  if (!typedData.types[typedData.primaryType]) {
    const availableTypes = Object.keys(typedData.types);
    throw new Error(
      `TypedData validation failed: primaryType "${typedData.primaryType}" not found in types. Available types: ${availableTypes.join(', ')}`
    );
  }
  
  console.log('TypedData validation passed');
}