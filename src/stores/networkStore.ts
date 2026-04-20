import { makeAutoObservable, runInAction } from "mobx"
import { networks, NetworkKey, DEFAULT_NETWORK, monadNetworks, MonadNetworkKey } from "@/config/network"

const NETWORK_STORAGE_KEY = "gwei-selected-network"

class NetworkStore {
  currentNetwork: NetworkKey = DEFAULT_NETWORK
  isInitialized: boolean = false

  constructor() {
    makeAutoObservable(this)
  }

  /**
   * Initialize store from localStorage (client-side only)
   */
  init() {
    if (this.isInitialized) return

    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(NETWORK_STORAGE_KEY)
      if (stored && stored in networks) {
        runInAction(() => {
          this.currentNetwork = stored as NetworkKey
        })
      }
    }

    runInAction(() => {
      this.isInitialized = true
    })
  }

  /**
   * Switch to a different network
   */
  setNetwork(network: NetworkKey) {
    if (!(network in networks)) {
      console.error(`[NetworkStore] Invalid network: ${network}`)
      return
    }

    this.currentNetwork = network

    if (typeof window !== "undefined") {
      localStorage.setItem(NETWORK_STORAGE_KEY, network)
    }

    // Trigger page reload to refresh all data for new network
    if (typeof window !== "undefined") {
      window.location.reload()
    }
  }

  /**
   * Get current network config
   */
  get config() {
    return networks[this.currentNetwork]
  }

  /**
   * Get chain ID
   */
  get chainId() {
    return this.config.chain.id
  }

  /**
   * Get display name
   */
  get displayName() {
    return this.config.displayName
  }

  /**
   * Get RPC URL
   */
  get rpcUrl() {
    return this.config.rpcUrl
  }

  /**
   * Get explorer URL
   */
  get explorerUrl() {
    return this.config.explorerUrl
  }

  /**
   * Check if current network is testnet
   */
  get isTestnet() {
    return this.config.isTestnet
  }

  /**
   * Check if current network is Monad (mainnet or testnet)
   */
  get isMonad() {
    return monadNetworks.includes(this.currentNetwork as MonadNetworkKey)
  }

  /**
   * Get available Monad networks for switcher
   */
  get availableMonadNetworks() {
    return monadNetworks.map(key => ({
      key,
      ...networks[key],
    }))
  }
}

const networkStore = new NetworkStore()

// Auto-initialize on client-side when module is loaded
if (typeof window !== "undefined") {
  networkStore.init()
}

export default networkStore
