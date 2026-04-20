import { Email } from "@/types/turnkey"

const SAVED_ACCOUNTS_KEY = 'gwei_exchange_saved_accounts'

export interface SavedAccount {
  email: Email
  lastUsed: string
  username?: string
  avatar?: string
}

export const saveAccount = (email: Email, username?: string, avatar?: string) => {
  try {
    const savedAccounts = getSavedAccounts()
    const existingAccountIndex = savedAccounts.findIndex(acc => acc.email === email)
    
    const accountData: SavedAccount = {
      email,
      lastUsed: new Date().toISOString(),
      username,
      avatar
    }

    if (existingAccountIndex >= 0) {
      // Update existing account
      savedAccounts[existingAccountIndex] = accountData
    } else {
      // Add new account
      savedAccounts.push(accountData)
    }

    // Sort by last used (most recent first)
    savedAccounts.sort((a, b) => 
      new Date(b.lastUsed).getTime() - new Date(a.lastUsed).getTime()
    )

    // Keep only the 5 most recent accounts
    const recentAccounts = savedAccounts.slice(0, 5)
    
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(recentAccounts))
    return true
  } catch (error) {
    console.error('Error saving account:', error)
    return false
  }
}

export const getSavedAccounts = (): SavedAccount[] => {
  try {
    const saved = localStorage.getItem(SAVED_ACCOUNTS_KEY)
    if (!saved) return []
    
    const accounts = JSON.parse(saved) as SavedAccount[]
    return Array.isArray(accounts) ? accounts : []
  } catch (error) {
    console.error('Error getting saved accounts:', error)
    return []
  }
}

export const removeSavedAccount = (email: Email) => {
  try {
    const savedAccounts = getSavedAccounts()
    const updatedAccounts = savedAccounts.filter(acc => acc.email !== email)
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updatedAccounts))
    return true
  } catch (error) {
    console.error('Error removing account:', error)
    return false
  }
}
