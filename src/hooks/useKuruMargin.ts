import { useState, useCallback, useMemo } from 'react';
import { useWallets } from '@/providers/wallet-provider';
import { useTurnkey } from '@turnkey/react-wallet-kit';
import { getTurnkeyWalletClient } from '@/lib/web3';
import {
  createPublicClient,
  Address,
  encodeFunctionData,
  erc20Abi,
  maxUint256,
  serializeTransaction,
  Hex,
  zeroAddress,
} from 'viem';
import { createProxyTransport } from '@/lib/rpc-transport';
import { networks } from '@/config/network';
import networkStore from '@/stores/networkStore';
import { TokenInfo } from '@/config/tokens';

// Kuru MarginAccount address on Monad Mainnet
const KURU_MARGIN_ACCOUNT: Address = '0x2A68ba1833cDf93fa9Da1EEbd7F46242aD8E90c5';

// Margin Account ABI (minimal - just what we need)
const MARGIN_ACCOUNT_ABI = [
  {
    type: 'function',
    name: 'deposit',
    inputs: [
      { name: '_user', type: 'address' },
      { name: '_token', type: 'address' },
      { name: '_amount', type: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'payable',
  },
  {
    type: 'function',
    name: 'getBalance',
    inputs: [
      { name: '_user', type: 'address' },
      { name: '_token', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'withdraw',
    inputs: [
      { name: '_token', type: 'address' },
      { name: '_amount', type: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'batchWithdrawMaxTokens',
    inputs: [{ name: '_tokens', type: 'address[]' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
] as const;

export interface KuruMarginResult {
  success: boolean;
  txHash?: string;
  error?: string;
}

export interface UseKuruMarginReturn {
  // Actions
  deposit: (token: TokenInfo, amount: bigint) => Promise<KuruMarginResult>;
  withdraw: (token: TokenInfo, amount: bigint) => Promise<KuruMarginResult>;
  withdrawAll: (tokens: TokenInfo[]) => Promise<KuruMarginResult>;

  // Read functions
  getMarginBalance: (token: TokenInfo) => Promise<bigint>;

  // State
  isLoading: boolean;
  isConnected: boolean;
}

export const useKuruMargin = (): UseKuruMarginReturn => {
  const [isLoading, setIsLoading] = useState(false);

  const { httpClient, signTransaction, wallets, session } = useTurnkey();
  const { state } = useWallets();
  const { selectedAccount } = state;

  const currentNetwork = networkStore.currentNetwork;
  const networkConfig = networks[currentNetwork];

  const isAuthenticated = useMemo(
    () => !!(httpClient && selectedAccount?.address && session?.organizationId),
    [httpClient, selectedAccount?.address, session?.organizationId]
  );

  const publicClient = useMemo(() => {
    return createPublicClient({
      transport: createProxyTransport(currentNetwork),
      chain: networkConfig.viemChain,
    });
  }, [currentNetwork, networkConfig]);

  /**
   * Get user's margin balance for a token
   */
  const getMarginBalance = useCallback(
    async (token: TokenInfo): Promise<bigint> => {
      if (!selectedAccount?.address) return 0n;

      try {
        const balance = await publicClient.readContract({
          address: KURU_MARGIN_ACCOUNT,
          abi: MARGIN_ACCOUNT_ABI,
          functionName: 'getBalance',
          args: [selectedAccount.address as Address, token.address],
        });
        return balance;
      } catch (error) {
        console.error('[KuruMargin] Failed to get balance:', error);
        return 0n;
      }
    },
    [publicClient, selectedAccount?.address]
  );

  /**
   * Deposit tokens to Kuru Margin Account
   */
  const deposit = useCallback(
    async (token: TokenInfo, amount: bigint): Promise<KuruMarginResult> => {
      if (!isAuthenticated || !selectedAccount?.address || !httpClient || !signTransaction) {
        return { success: false, error: 'Not authenticated' };
      }

      setIsLoading(true);

      try {
        const walletClient = await getTurnkeyWalletClient(
          httpClient as any,
          selectedAccount.address,
          currentNetwork
        );

        if (!walletClient) {
          throw new Error('Failed to create wallet client');
        }

        const userAddress = walletClient.account!.address;
        const isNativeToken = token.address === zeroAddress;

        // Step 1: Approve token if not native
        if (!isNativeToken) {
          const allowance = await publicClient.readContract({
            address: token.address,
            abi: erc20Abi,
            functionName: 'allowance',
            args: [userAddress, KURU_MARGIN_ACCOUNT],
          });

          if (allowance < amount) {
            console.log('[KuruMargin] Approving token with exact amount...');

            const approveData = encodeFunctionData({
              abi: erc20Abi,
              functionName: 'approve',
              args: [KURU_MARGIN_ACCOUNT, amount],
            });

            const approvalRequest = await walletClient.prepareTransactionRequest({
              to: token.address,
              data: approveData,
            });

            const unsignedApproval = serializeTransaction({
              chainId: networkConfig.viemChain.id,
              gas: approvalRequest.gas,
              maxFeePerGas: approvalRequest.maxFeePerGas,
              maxPriorityFeePerGas: approvalRequest.maxPriorityFeePerGas,
              nonce: approvalRequest.nonce,
              to: approvalRequest.to,
              data: approveData,
            });

            const walletAccount = wallets
              .flatMap((wallet) => wallet.accounts)
              .find((account) => account.address === selectedAccount.address);

            if (!walletAccount) throw new Error('Wallet account not found');

            const signedApproval = await signTransaction({
              unsignedTransaction: unsignedApproval,
              transactionType: 'TRANSACTION_TYPE_ETHEREUM',
              walletAccount,
            });

            const prefixedApproval = signedApproval.startsWith('0x') ? signedApproval : `0x${signedApproval}`;

            const approveTx = await publicClient.sendRawTransaction({
              serializedTransaction: prefixedApproval as Hex,
            });

            await publicClient.waitForTransactionReceipt({ hash: approveTx, timeout: 60000 });
            console.log('[KuruMargin] Token approved');
          }
        }

        // Step 2: Deposit to margin account
        console.log('[KuruMargin] Depositing to margin...');

        const depositData = encodeFunctionData({
          abi: MARGIN_ACCOUNT_ABI,
          functionName: 'deposit',
          args: [userAddress, token.address, amount],
        });

        const depositRequest = await walletClient.prepareTransactionRequest({
          to: KURU_MARGIN_ACCOUNT,
          data: depositData,
          value: isNativeToken ? amount : 0n,
        });

        const unsignedDeposit = serializeTransaction({
          chainId: networkConfig.viemChain.id,
          gas: depositRequest.gas,
          maxFeePerGas: depositRequest.maxFeePerGas,
          maxPriorityFeePerGas: depositRequest.maxPriorityFeePerGas,
          nonce: depositRequest.nonce,
          to: depositRequest.to,
          data: depositData,
          value: isNativeToken ? amount : 0n,
        });

        const walletAccount = wallets
          .flatMap((wallet) => wallet.accounts)
          .find((account) => account.address === selectedAccount.address);

        if (!walletAccount) throw new Error('Wallet account not found');

        const signedDeposit = await signTransaction({
          unsignedTransaction: unsignedDeposit,
          transactionType: 'TRANSACTION_TYPE_ETHEREUM',
          walletAccount,
        });

        const prefixedDeposit = signedDeposit.startsWith('0x') ? signedDeposit : `0x${signedDeposit}`;

        const depositTx = await publicClient.sendRawTransaction({
          serializedTransaction: prefixedDeposit as Hex,
        });

        await publicClient.waitForTransactionReceipt({ hash: depositTx, timeout: 60000 });

        console.log('[KuruMargin] Deposit successful:', depositTx);

        return { success: true, txHash: depositTx };
      } catch (error: any) {
        console.error('[KuruMargin] Deposit failed:', error);
        return { success: false, error: error.message || 'Deposit failed' };
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, selectedAccount?.address, httpClient, signTransaction, wallets, publicClient, currentNetwork, networkConfig]
  );

  /**
   * Withdraw tokens from Kuru Margin Account
   */
  const withdraw = useCallback(
    async (token: TokenInfo, amount: bigint): Promise<KuruMarginResult> => {
      if (!isAuthenticated || !selectedAccount?.address || !httpClient || !signTransaction) {
        return { success: false, error: 'Not authenticated' };
      }

      setIsLoading(true);

      try {
        const walletClient = await getTurnkeyWalletClient(
          httpClient as any,
          selectedAccount.address,
          currentNetwork
        );

        if (!walletClient) {
          throw new Error('Failed to create wallet client');
        }

        console.log('[KuruMargin] Withdrawing from margin...');

        const withdrawData = encodeFunctionData({
          abi: MARGIN_ACCOUNT_ABI,
          functionName: 'withdraw',
          args: [token.address, amount],
        });

        const withdrawRequest = await walletClient.prepareTransactionRequest({
          to: KURU_MARGIN_ACCOUNT,
          data: withdrawData,
        });

        const unsignedWithdraw = serializeTransaction({
          chainId: networkConfig.viemChain.id,
          gas: withdrawRequest.gas,
          maxFeePerGas: withdrawRequest.maxFeePerGas,
          maxPriorityFeePerGas: withdrawRequest.maxPriorityFeePerGas,
          nonce: withdrawRequest.nonce,
          to: withdrawRequest.to,
          data: withdrawData,
        });

        const walletAccount = wallets
          .flatMap((wallet) => wallet.accounts)
          .find((account) => account.address === selectedAccount.address);

        if (!walletAccount) throw new Error('Wallet account not found');

        const signedWithdraw = await signTransaction({
          unsignedTransaction: unsignedWithdraw,
          transactionType: 'TRANSACTION_TYPE_ETHEREUM',
          walletAccount,
        });

        const prefixedWithdraw = signedWithdraw.startsWith('0x') ? signedWithdraw : `0x${signedWithdraw}`;

        const withdrawTx = await publicClient.sendRawTransaction({
          serializedTransaction: prefixedWithdraw as Hex,
        });

        await publicClient.waitForTransactionReceipt({ hash: withdrawTx, timeout: 60000 });

        console.log('[KuruMargin] Withdraw successful:', withdrawTx);

        return { success: true, txHash: withdrawTx };
      } catch (error: any) {
        console.error('[KuruMargin] Withdraw failed:', error);
        return { success: false, error: error.message || 'Withdraw failed' };
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, selectedAccount?.address, httpClient, signTransaction, wallets, publicClient, currentNetwork, networkConfig]
  );

  /**
   * Withdraw all tokens from Kuru Margin Account
   */
  const withdrawAll = useCallback(
    async (tokens: TokenInfo[]): Promise<KuruMarginResult> => {
      if (!isAuthenticated || !selectedAccount?.address || !httpClient || !signTransaction) {
        return { success: false, error: 'Not authenticated' };
      }

      setIsLoading(true);

      try {
        const walletClient = await getTurnkeyWalletClient(
          httpClient as any,
          selectedAccount.address,
          currentNetwork
        );

        if (!walletClient) {
          throw new Error('Failed to create wallet client');
        }

        console.log('[KuruMargin] Batch withdrawing all tokens...');

        const tokenAddresses = tokens.map((t) => t.address);

        const withdrawData = encodeFunctionData({
          abi: MARGIN_ACCOUNT_ABI,
          functionName: 'batchWithdrawMaxTokens',
          args: [tokenAddresses],
        });

        const withdrawRequest = await walletClient.prepareTransactionRequest({
          to: KURU_MARGIN_ACCOUNT,
          data: withdrawData,
        });

        const unsignedWithdraw = serializeTransaction({
          chainId: networkConfig.viemChain.id,
          gas: withdrawRequest.gas,
          maxFeePerGas: withdrawRequest.maxFeePerGas,
          maxPriorityFeePerGas: withdrawRequest.maxPriorityFeePerGas,
          nonce: withdrawRequest.nonce,
          to: withdrawRequest.to,
          data: withdrawData,
        });

        const walletAccount = wallets
          .flatMap((wallet) => wallet.accounts)
          .find((account) => account.address === selectedAccount.address);

        if (!walletAccount) throw new Error('Wallet account not found');

        const signedWithdraw = await signTransaction({
          unsignedTransaction: unsignedWithdraw,
          transactionType: 'TRANSACTION_TYPE_ETHEREUM',
          walletAccount,
        });

        const prefixedWithdraw = signedWithdraw.startsWith('0x') ? signedWithdraw : `0x${signedWithdraw}`;

        const withdrawTx = await publicClient.sendRawTransaction({
          serializedTransaction: prefixedWithdraw as Hex,
        });

        await publicClient.waitForTransactionReceipt({ hash: withdrawTx, timeout: 60000 });

        console.log('[KuruMargin] Batch withdraw successful:', withdrawTx);

        return { success: true, txHash: withdrawTx };
      } catch (error: any) {
        console.error('[KuruMargin] Batch withdraw failed:', error);
        return { success: false, error: error.message || 'Batch withdraw failed' };
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, selectedAccount?.address, httpClient, signTransaction, wallets, publicClient, currentNetwork, networkConfig]
  );

  return {
    deposit,
    withdraw,
    withdrawAll,
    getMarginBalance,
    isLoading,
    isConnected: isAuthenticated,
  };
};
