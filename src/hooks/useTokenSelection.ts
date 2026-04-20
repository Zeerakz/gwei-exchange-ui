import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { TokenInfo, getTokenBySymbol, POPULAR_PAIRS, getTokenListForNetwork, getTokensForNetwork, POPULAR_PAIRS_BY_NETWORK } from '@/config/tokens';
import networkStore from '@/stores/networkStore';

export interface TokenPair {
  from: TokenInfo;
  to: TokenInfo;
}

export interface UseTokenSelectionReturn {
  // Current selection
  fromToken: TokenInfo;
  toToken: TokenInfo;
  
  // Actions
  setFromToken: (token: TokenInfo) => void;
  setToToken: (token: TokenInfo) => void;
  swapTokens: () => void;
  selectPair: (from: string, to: string) => void;
  
  // Utils
  getAvailableTokens: () => TokenInfo[];
  getFromTokenOptions: () => TokenInfo[];
  getToTokenOptions: () => TokenInfo[];
  getPopularPairs: () => { from: string; to: string }[];
  isValidPair: (from: TokenInfo, to: TokenInfo) => boolean;
  
  // State
  canSwap: boolean;
}

export const useTokenSelection = (
  initialFromSymbol: string = 'USDT',
  initialToSymbol: string = 'WMON',
  excludeNative: boolean = true
): UseTokenSelectionReturn => {
  // Get network-aware token list
  const currentNetwork = networkStore.currentNetwork;
  const currentTokenList = useMemo(() => getTokenListForNetwork(currentNetwork), [currentNetwork]);
  const currentTokens = useMemo(() => getTokensForNetwork(currentNetwork), [currentNetwork]);

  const [fromToken, setFromTokenState] = useState<TokenInfo>(
    getTokenBySymbol(initialFromSymbol, currentNetwork) || currentTokens.USDT || currentTokens.USDC || currentTokenList[0]
  );
  const [toToken, setToTokenState] = useState<TokenInfo>(
    getTokenBySymbol(initialToSymbol, currentNetwork) || currentTokens.WMON || currentTokenList[1]
  );

  // Track previous network to detect changes
  const prevNetworkRef = useRef(currentNetwork);

  // Reset tokens when network changes
  useEffect(() => {
    if (prevNetworkRef.current === currentNetwork) return;

    console.log(`[useTokenSelection] Network changed: ${prevNetworkRef.current} -> ${currentNetwork}`);
    prevNetworkRef.current = currentNetwork;

    // Find same token symbols in new network or fallback to defaults
    const newFromToken = getTokenBySymbol(fromToken.symbol, currentNetwork)
      || currentTokens.USDT
      || currentTokens.USDC
      || currentTokenList[0];
    const newToToken = getTokenBySymbol(toToken.symbol, currentNetwork)
      || currentTokens.WMON
      || currentTokenList[1];

    if (newFromToken.address !== fromToken.address) {
      console.log(`[useTokenSelection] Updating fromToken for new network`);
      setFromTokenState(newFromToken);
    }
    if (newToToken.address !== toToken.address) {
      console.log(`[useTokenSelection] Updating toToken for new network`);
      setToTokenState(newToToken);
    }
  }, [currentNetwork, currentTokenList, currentTokens, fromToken.symbol, fromToken.address, toToken.symbol, toToken.address]);

  // Get available tokens (optionally exclude native tokens)
  const getAvailableTokens = useCallback((): TokenInfo[] => {
    return currentTokenList.filter(token => {
      if (excludeNative && token.isNative) return false;
      if (token.address === "0x0000000000000000000000000000000000000000") return false;
      return true;
    });
  }, [currentTokenList, excludeNative]);

  const availableTokens = useMemo(() => getAvailableTokens(), [getAvailableTokens]);

  // Get token options for FROM selection (exclude current TO token)
  const getFromTokenOptions = useCallback((): TokenInfo[] => {
    return availableTokens.filter(token => token.symbol !== toToken.symbol);
  }, [availableTokens, toToken.symbol]);

  // Get token options for TO selection (exclude current FROM token)
  const getToTokenOptions = useCallback((): TokenInfo[] => {
    return availableTokens.filter(token => token.symbol !== fromToken.symbol);
  }, [availableTokens, fromToken.symbol]);

  // Check if a token pair is valid
  const isValidPair = useCallback((from: TokenInfo, to: TokenInfo): boolean => {
    return from.symbol !== to.symbol && 
           availableTokens.some(t => t.symbol === from.symbol) &&
           availableTokens.some(t => t.symbol === to.symbol);
  }, [availableTokens]);

  // Set FROM token with validation
  const setFromToken = useCallback((token: TokenInfo) => {
    if (!availableTokens.some(t => t.symbol === token.symbol)) {
      console.warn(`TokenSelection: ${token.symbol} is not in available tokens list`);
      return;
    }

    if (token.symbol === toToken.symbol) {
      // If trying to set the same token, swap them
      setFromTokenState(toToken);
      setToTokenState(token);
    } else {
      setFromTokenState(token);
    }
  }, [availableTokens, toToken]);

  // Set TO token with validation  
  const setToToken = useCallback((token: TokenInfo) => {
    if (!availableTokens.some(t => t.symbol === token.symbol)) {
      console.warn(`TokenSelection: ${token.symbol} is not in available tokens list`);
      return;
    }

    if (token.symbol === fromToken.symbol) {
      // If trying to set the same token, swap them
      setToTokenState(fromToken);
      setFromTokenState(token);
    } else {
      setToTokenState(token);
    }
  }, [availableTokens, fromToken]);

  // Swap FROM and TO tokens
  const swapTokens = useCallback(() => {
    const temp = fromToken;
    setFromTokenState(toToken);
    setToTokenState(temp);
  }, [fromToken, toToken]);

  // Select a specific pair by symbols
  const selectPair = useCallback((fromSymbol: string, toSymbol: string) => {
    const fromTokenOption = getTokenBySymbol(fromSymbol, currentNetwork);
    const toTokenOption = getTokenBySymbol(toSymbol, currentNetwork);

    if (!fromTokenOption || !toTokenOption) {
      console.warn(`TokenSelection: Invalid pair ${fromSymbol}/${toSymbol}`);
      return;
    }

    if (!availableTokens.some(t => t.symbol === fromSymbol) ||
        !availableTokens.some(t => t.symbol === toSymbol)) {
      console.warn(`TokenSelection: Pair ${fromSymbol}/${toSymbol} contains unavailable tokens`);
      return;
    }

    setFromTokenState(fromTokenOption);
    setToTokenState(toTokenOption);
  }, [availableTokens, currentNetwork]);

  // Get popular pairs (filtered by available tokens) - use network-specific pairs
  const networkPopularPairs = useMemo(() =>
    POPULAR_PAIRS_BY_NETWORK[currentNetwork] || POPULAR_PAIRS,
    [currentNetwork]
  );

  const getPopularPairs = useCallback(() => {
    return networkPopularPairs.filter(pair =>
      availableTokens.some(t => t.symbol === pair.from) &&
      availableTokens.some(t => t.symbol === pair.to)
    );
  }, [availableTokens, networkPopularPairs]);

  // Check if current pair is valid and different
  const canSwap = useMemo(() => {
    return isValidPair(fromToken, toToken);
  }, [fromToken, toToken, isValidPair]);

  // Validate tokens on mount and when available tokens change
  useEffect(() => {
    if (!isValidPair(fromToken, toToken)) {
      // Reset to default valid pair if current pair becomes invalid
      const defaultFrom = availableTokens.find(t => t.symbol === 'USDT') || availableTokens[0];
      const defaultTo = availableTokens.find(t => t.symbol === 'WMON' && t.symbol !== defaultFrom?.symbol) || 
                       availableTokens.find(t => t.symbol !== defaultFrom?.symbol) || 
                       availableTokens[1];
      
      if (defaultFrom && defaultTo) {
        setFromTokenState(defaultFrom);
        setToTokenState(defaultTo);
      }
    }
  }, [availableTokens, fromToken, toToken, isValidPair]);

  return {
    // Current selection
    fromToken,
    toToken,
    
    // Actions
    setFromToken,
    setToToken,
    swapTokens,
    selectPair,
    
    // Utils
    getAvailableTokens,
    getFromTokenOptions,
    getToTokenOptions,
    getPopularPairs,
    isValidPair,
    
    // State
    canSwap,
  };
};