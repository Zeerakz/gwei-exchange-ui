/**
 * useFavorites - Optimistic Updates for Favorites
 *
 * Features:
 * - Instant UI feedback (no loading delay)
 * - Automatic rollback on error
 * - localStorage as offline cache
 * - API sync in background
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { userApi } from '@/lib/api/userApi'
import { useWallets } from '@/providers/wallet-provider'

// Default favorites
const DEFAULT_FAVORITES = [
  'spot-WMON',
  'lend-WMON',
  'pool-WMON/USDT'
]

export function useFavorites() {
  const queryClient = useQueryClient()
  const { state } = useWallets()
  // Use wallet address from WalletsProvider (source of truth)
  const userAddress = state.selectedAccount?.address

  // Debug logging
  if (typeof window !== 'undefined') {
    // console.log('[useFavorites] userAddress:', userAddress)
    // console.log('[useFavorites] selectedAccount:', state.selectedAccount)
  }

  // Query: Get favorites from API or localStorage
  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ['favorites', userAddress],
    queryFn: () => userApi.getFavorites(userAddress),
    staleTime: 5 * 60 * 1000, // 5 minutes
    // Use localStorage as placeholder while fetching
    placeholderData: () => {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('coinFavorites')
        return stored ? JSON.parse(stored) : DEFAULT_FAVORITES
      }
      return DEFAULT_FAVORITES
    }
  })

  // Mutation: Add favorite with optimistic update
  const addFavorite = useMutation({
    mutationFn: (coinId: string) => {
      // console.log('[useFavorites] addFavorite called:', { userAddress, coinId })
      // If logged in, sync with API. Otherwise just update localStorage
      if (userAddress) {
        // console.log('[useFavorites] Calling API to add favorite')
        return userApi.addFavorite(userAddress, coinId)
      }
      // console.log('[useFavorites] No userAddress, skipping API call')
      return Promise.resolve()
    },

    // 1. Optimistic update (runs immediately)
    onMutate: async (coinId) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['favorites', userAddress] })

      // Snapshot the previous value for rollback
      const previous = queryClient.getQueryData(['favorites', userAddress]) as string[] | undefined

      // Optimistically update the cache
      queryClient.setQueryData(['favorites', userAddress], (old: string[] = []) => {
        // Don't add if already exists
        if (old.includes(coinId)) return old

        const newFavorites = [...old, coinId]

        // Update localStorage immediately (for instant persistence)
        if (typeof window !== 'undefined') {
          localStorage.setItem('coinFavorites', JSON.stringify(newFavorites))
        }

        return newFavorites
      })

      // Return context for rollback
      return { previous }
    },

    // 2. On error: Rollback
    onError: (err, coinId, context) => {
      console.error('Failed to add favorite:', err)

      // Rollback cache
      if (context?.previous) {
        queryClient.setQueryData(['favorites', userAddress], context.previous)

        // Rollback localStorage
        if (typeof window !== 'undefined') {
          localStorage.setItem('coinFavorites', JSON.stringify(context.previous))
        }
      }
    },

    // 3. On settled: Refetch to ensure sync
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites', userAddress] })
    }
  })

  // Mutation: Remove favorite with optimistic update
  const removeFavorite = useMutation({
    mutationFn: (coinId: string) => {
      // console.log('[useFavorites] removeFavorite called:', { userAddress, coinId })
      if (userAddress) {
        // console.log('[useFavorites] Calling API to remove favorite')
        return userApi.removeFavorite(userAddress, coinId)
      }
      // console.log('[useFavorites] No userAddress, skipping API call')
      return Promise.resolve()
    },

    onMutate: async (coinId) => {
      await queryClient.cancelQueries({ queryKey: ['favorites', userAddress] })
      const previous = queryClient.getQueryData(['favorites', userAddress]) as string[] | undefined

      queryClient.setQueryData(['favorites', userAddress], (old: string[] = []) => {
        const newFavorites = old.filter(id => id !== coinId)

        if (typeof window !== 'undefined') {
          localStorage.setItem('coinFavorites', JSON.stringify(newFavorites))
        }

        return newFavorites
      })

      return { previous }
    },

    onError: (err, coinId, context) => {
      console.error('Failed to remove favorite:', err)

      if (context?.previous) {
        queryClient.setQueryData(['favorites', userAddress], context.previous)

        if (typeof window !== 'undefined') {
          localStorage.setItem('coinFavorites', JSON.stringify(context.previous))
        }
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites', userAddress] })
    }
  })

  // Helper: Toggle favorite (add or remove)
  const toggleFavorite = (coinId: string) => {
    if (favorites.includes(coinId)) {
      removeFavorite.mutate(coinId)
    } else {
      addFavorite.mutate(coinId)
    }
  }

  // Helper: Check if coin is favorited
  const isFavorite = (coinId: string): boolean => {
    return favorites.includes(coinId)
  }

  return {
    favorites,
    isLoading,
    addFavorite: addFavorite.mutate,
    removeFavorite: removeFavorite.mutate,
    toggleFavorite,
    isFavorite,
    // Expose mutation states for loading indicators (optional)
    isAdding: addFavorite.isPending,
    isRemoving: removeFavorite.isPending
  }
}
