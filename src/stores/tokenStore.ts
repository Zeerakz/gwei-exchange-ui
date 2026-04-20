import { makeAutoObservable } from "mobx"

interface Token {
  symbol: string
  address: string // Tambahkan address untuk token
}

class TokenStore {
  tokens: Token[] = []
  balances: Record<string, number> = {} // Menyimpan balance berdasarkan address token

  constructor() {
    makeAutoObservable(this)
  }

  setTokens(tokens: Token[]) {
    this.tokens = tokens
  }

  setBalance(tokenAddress: string, balance: number) {
    this.balances[tokenAddress] = balance
  }

  getBalance(tokenAddress: string) {
    return this.balances[tokenAddress] || 0 // Mendapatkan balance token, default 0 jika tidak ada
  }

  resetBalances() {
    this.balances = Object.keys(this.balances).reduce(
      (acc, tokenAddress) => {
        acc[tokenAddress] = 0
        return acc
      },
      {} as Record<string, number>
    )
    console.log(this.balances)
  }
}

const tokenStore = new TokenStore()
export default tokenStore
