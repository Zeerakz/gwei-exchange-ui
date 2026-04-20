import { makeAutoObservable } from "mobx"

interface User {
  userId?: string
  username?: string
  email?: string
  wallet?: string
}

class UserStore {
  user: User | null = null
  isConnected: boolean = false
  network: string = "start"

  constructor() {
    makeAutoObservable(this)
  }

  setUser(user: Partial<User>) {
    this.user = { ...(this.user || {}), ...user } as User
    this.isConnected = true
  }

  setNetwork(network: string) {
    this.network = network
  }

  logout() {
    this.user = null
    this.isConnected = false
    // Keep hasLoggedInThisSession = true so subsequent logins don't reload
  }

  get isLoggedIn(): boolean {
    return this.isConnected && !!this.user
  }
}

const userStore = new UserStore()
export default userStore
