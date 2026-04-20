import { isAddress, parseUnits } from 'viem';
import { TokenInfo, TOKEN_LIST, getTokenByAddress, getTokenBySymbol } from '@/config/tokens';

// Security validation utilities for production trading

export interface SecurityValidationResult {
  isValid: boolean;
  error?: string;
  warning?: string;
}

// Address validation
export function validateAddress(address: string): SecurityValidationResult {
  if (!address || typeof address !== 'string') {
    return { isValid: false, error: 'Address is required' };
  }

  if (!isAddress(address)) {
    return { isValid: false, error: 'Invalid Ethereum address format' };
  }

  // Allow zero address only for native tokens
  const isZeroAddress = address.toLowerCase() === '0x0000000000000000000000000000000000000000';
  // Note: We'll validate zero address in context of token validation instead

  return { isValid: true };
}

// Token validation
export function validateToken(tokenInput: string | TokenInfo): SecurityValidationResult {
  let token: TokenInfo | undefined;

  if (typeof tokenInput === 'string') {
    // Try to find by symbol first, then by address
    token = getTokenBySymbol(tokenInput) || getTokenByAddress(tokenInput);
  } else {
    token = tokenInput;
  }

  if (!token) {
    return { isValid: false, error: 'Token not found or not supported' };
  }

  // Validate token properties
  if (!token.address || !isAddress(token.address)) {
    return { isValid: false, error: 'Token has invalid address' };
  }

  // For native tokens, zero address is allowed
  const isZeroAddress = token.address.toLowerCase() === '0x0000000000000000000000000000000000000000';
  if (isZeroAddress && !token.isNative) {
    return { isValid: false, error: 'Zero address only allowed for native tokens' };
  }

  if (!token.symbol || typeof token.symbol !== 'string') {
    return { isValid: false, error: 'Token has invalid symbol' };
  }

  if (typeof token.decimals !== 'number' || token.decimals < 0 || token.decimals > 18) {
    return { isValid: false, error: 'Token has invalid decimals' };
  }

  // Check if token is in our supported list
  const isSupported = TOKEN_LIST.some(t => 
    t.address.toLowerCase() === token!.address.toLowerCase()
  );

  if (!isSupported) {
    return { 
      isValid: false, 
      error: 'Token is not in the supported token list. This may be a security risk.' 
    };
  }

  return { isValid: true };
}

// Amount validation
export function validateAmount(
  amount: string, 
  token: TokenInfo, 
  balance?: bigint
): SecurityValidationResult {
  if (!amount || typeof amount !== 'string') {
    return { isValid: false, error: 'Amount is required' };
  }

  // Check for valid number format
  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || !isFinite(numAmount)) {
    return { isValid: false, error: 'Invalid amount format' };
  }

  if (numAmount <= 0) {
    return { isValid: false, error: 'Amount must be greater than 0' };
  }

  // Check for reasonable maximum (prevent potential overflow)
  if (numAmount > 1e12) {
    return { isValid: false, error: 'Amount exceeds maximum allowed value' };
  }

  try {
    // Try to parse the amount with token decimals
    const amountWei = parseUnits(amount, token.decimals);

    // Check balance if provided
    if (balance !== undefined && amountWei > balance) {
      return { 
        isValid: false, 
        error: `Insufficient ${token.symbol} balance` 
      };
    }

    // Warning for very small amounts
    if (numAmount < 0.000001) {
      return { 
        isValid: true, 
        warning: 'Very small amount may result in failed transaction due to gas costs' 
      };
    }

  } catch (error) {
    return { isValid: false, error: 'Failed to parse amount with token decimals' };
  }

  return { isValid: true };
}

// Slippage validation
export function validateSlippage(slippage: number): SecurityValidationResult {
  if (typeof slippage !== 'number' || isNaN(slippage)) {
    return { isValid: false, error: 'Invalid slippage value' };
  }

  if (slippage < 0.1) {
    return { 
      isValid: false, 
      error: 'Slippage too low. Minimum 0.1% required to prevent transaction failures' 
    };
  }

  if (slippage > 50) {
    return { 
      isValid: false, 
      error: 'Slippage too high. Maximum 50% allowed for security' 
    };
  }

  if (slippage > 5) {
    return { 
      isValid: true, 
      warning: 'High slippage may result in significant price impact' 
    };
  }

  return { isValid: true };
}

// Trading pair validation
export function validateTradingPair(
  fromToken: TokenInfo, 
  toToken: TokenInfo
): SecurityValidationResult {
  const fromValidation = validateToken(fromToken);
  if (!fromValidation.isValid) {
    return { isValid: false, error: `From token: ${fromValidation.error}` };
  }

  const toValidation = validateToken(toToken);
  if (!toValidation.isValid) {
    return { isValid: false, error: `To token: ${toValidation.error}` };
  }

  if (fromToken.symbol === toToken.symbol) {
    return { isValid: false, error: 'Cannot swap the same token' };
  }

  if (fromToken.address.toLowerCase() === toToken.address.toLowerCase()) {
    return { isValid: false, error: 'Cannot swap tokens with the same address' };
  }

  return { isValid: true };
}

// Recipient validation
export function validateRecipient(
  recipient: string,
  senderAddress?: string
): SecurityValidationResult {
  const addressValidation = validateAddress(recipient);
  if (!addressValidation.isValid) {
    return addressValidation;
  }

  // Warning if sending to self
  if (senderAddress && recipient.toLowerCase() === senderAddress.toLowerCase()) {
    return { 
      isValid: true, 
      warning: 'Sending to your own address' 
    };
  }

  return { isValid: true };
}

// Comprehensive swap parameters validation
export function validateSwapParams(params: {
  fromToken: TokenInfo;
  toToken: TokenInfo;
  amountIn: string;
  amountOutMin: string;
  recipient: string;
  slippageTolerance: number;
  fromBalance?: bigint;
  senderAddress?: string;
}): SecurityValidationResult {
  // Validate trading pair
  const pairValidation = validateTradingPair(params.fromToken, params.toToken);
  if (!pairValidation.isValid) {
    return pairValidation;
  }

  // Validate input amount
  const amountInValidation = validateAmount(params.amountIn, params.fromToken, params.fromBalance);
  if (!amountInValidation.isValid) {
    return { isValid: false, error: `Input amount: ${amountInValidation.error}` };
  }

  // Validate output amount
  const amountOutValidation = validateAmount(params.amountOutMin, params.toToken);
  if (!amountOutValidation.isValid) {
    return { isValid: false, error: `Output amount: ${amountOutValidation.error}` };
  }

  // Validate recipient
  const recipientValidation = validateRecipient(params.recipient, params.senderAddress);
  if (!recipientValidation.isValid) {
    return { isValid: false, error: `Recipient: ${recipientValidation.error}` };
  }

  // Validate slippage
  const slippageValidation = validateSlippage(params.slippageTolerance);
  if (!slippageValidation.isValid) {
    return { isValid: false, error: `Slippage: ${slippageValidation.error}` };
  }

  // Collect warnings
  const warnings = [
    amountInValidation.warning,
    amountOutValidation.warning,
    recipientValidation.warning,
    slippageValidation.warning,
  ].filter(Boolean);

  return { 
    isValid: true, 
    warning: warnings.length > 0 ? warnings.join('; ') : undefined 
  };
}

// Comprehensive send parameters validation
export function validateSendParams(params: {
  token: TokenInfo;
  amount: string;
  recipient: string;
  balance?: bigint;
  senderAddress?: string;
}): SecurityValidationResult {
  // Validate token
  const tokenValidation = validateToken(params.token);
  if (!tokenValidation.isValid) {
    return tokenValidation;
  }

  // Validate amount
  const amountValidation = validateAmount(params.amount, params.token, params.balance);
  if (!amountValidation.isValid) {
    return amountValidation;
  }

  // Validate recipient
  const recipientValidation = validateRecipient(params.recipient, params.senderAddress);
  if (!recipientValidation.isValid) {
    return recipientValidation;
  }

  return { 
    isValid: true,
    warning: [amountValidation.warning, recipientValidation.warning]
      .filter(Boolean)
      .join('; ') || undefined
  };
}

// Rate limiting helper
export class RateLimit {
  private attempts: Map<string, number[]> = new Map();
  
  constructor(
    private maxAttempts: number = 10,
    private windowMs: number = 60000 // 1 minute
  ) {}

  checkLimit(key: string): boolean {
    const now = Date.now();
    const attempts = this.attempts.get(key) || [];
    
    // Remove old attempts outside the window
    const validAttempts = attempts.filter(time => now - time < this.windowMs);
    
    if (validAttempts.length >= this.maxAttempts) {
      return false; // Rate limit exceeded
    }
    
    validAttempts.push(now);
    this.attempts.set(key, validAttempts);
    return true;
  }

  reset(key?: string) {
    if (key) {
      this.attempts.delete(key);
    } else {
      this.attempts.clear();
    }
  }
}

// Create a global rate limiter for transaction attempts
export const transactionRateLimit = new RateLimit(5, 60000); // 5 attempts per minute