/**
 * useUserSettings - Optimistic Updates for User Settings
 *
 * Features:
 * - Instant UI feedback for theme, language, etc changes
 * - Automatic rollback on error
 * - localStorage as offline cache
 * - API sync in background
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { userApi, UserSettings, DEFAULT_SETTINGS } from '@/lib/api/userApi'
import { useWallets } from '@/providers/wallet-provider'

export function useUserSettings() {
  const queryClient = useQueryClient()
  const { state } = useWallets()
  // Use wallet address from WalletsProvider (source of truth)
  const userAddress = state.selectedAccount?.address

  // Query: Get user settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ['userSettings', userAddress],
    queryFn: () => {
      if (!userAddress) {
        // Not logged in, use localStorage
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('userSettings')
          return stored ? JSON.parse(stored) : DEFAULT_SETTINGS
        }
        return DEFAULT_SETTINGS
      }
      return userApi.getSettings(userAddress)
    },
    staleTime: 10 * 60 * 1000, // 10 minutes (settings don't change often)
    // Use localStorage as placeholder
    placeholderData: () => {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('userSettings')
        return stored ? JSON.parse(stored) : DEFAULT_SETTINGS
      }
      return DEFAULT_SETTINGS
    }
  })

  // Mutation: Update settings with optimistic update
  const updateSettings = useMutation({
    mutationFn: (newSettings: Partial<UserSettings>) => {
      if (userAddress) {
        return userApi.updateSettings(userAddress, newSettings)
      }
      return Promise.resolve()
    },

    // 1. Optimistic update (runs immediately)
    onMutate: async (newSettings) => {
      await queryClient.cancelQueries({ queryKey: ['userSettings', userAddress] })

      const previous = queryClient.getQueryData(['userSettings', userAddress]) as UserSettings | undefined

      queryClient.setQueryData(['userSettings', userAddress], (old: UserSettings) => {
        const updated = { ...old, ...newSettings }

        // Update localStorage immediately
        if (typeof window !== 'undefined') {
          localStorage.setItem('userSettings', JSON.stringify(updated))
        }

        return updated
      })

      return { previous }
    },

    // 2. On error: Rollback
    onError: (err, variables, context) => {
      console.error('Failed to update settings:', err)

      if (context?.previous) {
        queryClient.setQueryData(['userSettings', userAddress], context.previous)

        if (typeof window !== 'undefined') {
          localStorage.setItem('userSettings', JSON.stringify(context.previous))
        }
      }
    },

    // 3. On settled: Refetch to ensure sync
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['userSettings', userAddress] })
    }
  })

  // Helper: Update a single setting
  const updateSetting = <K extends keyof UserSettings>(
    key: K,
    value: UserSettings[K]
  ) => {
    updateSettings.mutate({ [key]: value } as Partial<UserSettings>)
  }

  return {
    settings: settings || DEFAULT_SETTINGS,
    isLoading,
    updateSettings: updateSettings.mutate,
    updateSetting,
    isUpdating: updateSettings.isPending
  }
}

// Re-export types for convenience
export type { UserSettings }
export { DEFAULT_SETTINGS }
