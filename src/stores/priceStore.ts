import { Item } from "@/static/interface"
import userStore from "@/stores/userStore" // Asumsi userStore sudah diimpor
import { autorun, makeAutoObservable, reaction, runInAction } from "mobx"

class PriceStore {
  mainnetItems: Item[] = [
    {
      name: "USDC",
      currentPrice: 1,
      address: "0x26a69c93Fbda73A5a46D79bdfCD282B947b741BE",
      decimals: 6,
      data: {
        id: "eaa020c61cc479712813461ce153894a96a6c00b21ed0cfc2798d1f9a9e9c94a",
        attributes: {
          asset_type: "Crypto",
          base: "USDC",
          description: "USD COIN / US DOLLAR",
          generic_symbol: "USDCUSD",
          publish_interval: "1",
          quote_currency: "USD",
          symbol: "Crypto.USDC/USD",
          weekly_schedule: "America/New_York,O,O,O,O,O,O,O",
        },
      },
    },
    {
      name: "BTC",
      currentPrice: 1,
      address: "0x574084E6A21cD334277B79f35F98C0Aae24E0030",
      decimals: 18,
      data: {
        id: "e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43",
        attributes: {
          asset_type: "Crypto",
          base: "BTC",
          description: "BITCOIN / US DOLLAR",
          generic_symbol: "BTCUSD",
          publish_interval: "1",
          quote_currency: "USD",
          symbol: "Crypto.BTC/USD",
          weekly_schedule: "America/New_York,O,O,O,O,O,O,O",
        },
      },
    },
    {
      name: "SOL",
      currentPrice: 1,
      address: "0x945d9Eb083b477472870B2D1a3FAbaFc7ad70F00",
      decimals: 18,
      data: {
        id: "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d",
        attributes: {
          asset_type: "Crypto",
          base: "SOL",
          description: "SOLANA / US DOLLAR",
          generic_symbol: "SOLUSD",
          publish_interval: "1",
          quote_currency: "USD",
          symbol: "Crypto.SOL/USD",
          weekly_schedule: "America/New_York,O,O,O,O,O,O,O",
        },
      },
    },
  ]

  testnetItems: Item[] = [
    {
      name: "USDT",
      currentPrice: 1,
      address: "0x26a69c93Fbda73A5a46D79bdfCD282B947b741BE",
      decimals: 6,
      data: {
        id: "1",
        attributes: {
          asset_type: "Crypto",
          base: "USDT",
          description: "MockUSDT COIN / US DOLLAR",
          generic_symbol: "USDCUSD",
          publish_interval: "1",
          quote_currency: "USD",
          symbol: "Crypto.USDC/USD",
          weekly_schedule: "America/New_York,O,O,O,O,O,O,O",
        },
      },
    },
    {
      name: "BTC",
      currentPrice: 1,
      address: "0x574084E6A21cD334277B79f35F98C0Aae24E0030",
      decimals: 18,
      data: {
        id: "2",
        attributes: {
          asset_type: "Crypto",
          base: "BTC",
          description: "MockwBTC / US DOLLAR",
          generic_symbol: "BTCUSD",
          publish_interval: "1",
          quote_currency: "USD",
          symbol: "Crypto.BTC/USD",
          weekly_schedule: "America/New_York,O,O,O,O,O,O,O",
        },
      },
    },
    {
      name: "TKA",
      currentPrice: 1,
      address: "0x945d9Eb083b477472870B2D1a3FAbaFc7ad70F00",
      decimals: 18,
      data: {
        id: "3",
        attributes: {
          asset_type: "Crypto",
          base: "SOL",
          description: "SOLANA / US DOLLAR",
          generic_symbol: "SOLUSD",
          publish_interval: "1",
          quote_currency: "USD",
          symbol: "Crypto.SOL/USD",
          weekly_schedule: "America/New_York,O,O,O,O,O,O,O",
        },
      },
    },
    // Item lain untuk testnet...
  ]

  items: Item[] = []
  itemMap = new Map<string, any>() // To store additional data such as IDs
  // PERFORMANCE: Maps for O(1) lookups instead of O(n) array.find()
  private itemByName = new Map<string, Item>()
  private itemByAddress = new Map<string, Item>()
  defaultPrice = 0 // Default price for items not yet updated

  firstSelectedItem: Item | null = null
  secondSelectedItem: Item | null = null
  firstInputValue: string = ""
  secondInputValue: string = ""

  constructor() {
    makeAutoObservable(this)
    // this.initializeItems();

    // Observasi terhadap perubahan jaringan
    this.initializeItems(userStore.network)
    // autorun(() => {
    //   this.initializeItems(userStore.network);
    // });

    // Reaksi terhadap perubahan network secara spesifik
    reaction(
      () => userStore.network,
      (network) => {
        // this.itemMap.clear();
        // this.items = [];
        this.initializeItems(network)
      }
    )
  }

  // Initialize items with default values and fetch price IDs
  async initializeItems(network: any) {
    console.log(network)

    this.items = network === "Ethereum" ? this.mainnetItems : this.testnetItems

    runInAction(async () => {
      // PERFORMANCE: Clear and rebuild lookup maps
      this.itemByName.clear()
      this.itemByAddress.clear()

      // Muat item default ke itemMap dan inisialisasi harga
      this.items.forEach((item) => {
        this.itemMap.set(item.data.id, item)
        // PERFORMANCE: Build O(1) lookup maps
        this.itemByName.set(item.name, item)
        if (item.address) {
          this.itemByAddress.set(item.address.toLowerCase(), item)
        }
        // this.updatePriceById(item.data.id); // Inisialisasi harga dari API
      })
    })
  }

  // Fetch price IDs from the API and update items
  async fetchPriceIds() {
    const url =
      userStore.network === "Ethereum"
        ? "https://hermes.pyth.network/v2/price_feeds?asset_type=crypto"
        : "https://testnet.pyth.network/v2/price_feeds?asset_type=crypto"

    try {
      const response = await fetch(url)
      const data = await response.json()

      runInAction(() => {
        let updatedCount = 0
        data.forEach((item: any) => {
          this.itemMap.set(item.id, item)
          const existingItem = this.items.find(
            (i) => i.name === item.attributes.base
          )
          if (existingItem && updatedCount < 3) {
            existingItem.data = item
            // to update only first 3 item
            this.updatePriceById(item.id) // Update price based on ID
            updatedCount += 1
          } else {
            this.items.push({
              name: item.attributes.base,
              currentPrice: this.defaultPrice,
              data: item,
            })
          }
        })
      })
    } catch (error) {
      console.error("Failed to fetch price IDs:", error)
    }
  }

  // Fetch the latest prices based on the provided IDs
  async fetchLatestPrices(ids: string[]) {
    try {
      const url = `https://hermes.pyth.network/v2/updates/price/latest?${ids.map((id) => `ids[]=${id}`).join("&")}`
      const response = await fetch(url)
      const data = await response.json()

      if (Array.isArray(data.parsed)) {
        runInAction(() => {
          // Update prices for the given IDs
          data.parsed.forEach((update: any) => {
            // Find the item based on the ID
            const item = this.items.find(
              (item) =>
                this.itemMap.get(update.id)?.attributes.base === item.name
            )
            if (item) {
              item.currentPrice =
                parseFloat(update.price.price) * Math.pow(10, update.price.expo)
              console.log("Updated item:", item)
            } else {
              console.log("Item not found for ID:", update.id)
            }
          })
        })
      } else {
        console.error("Invalid response format for latest prices:", data)
      }
    } catch (error) {
      console.error("Failed to fetch latest prices:", error)
    }
  }

  // Fetch and update price for a specific ID
  async updatePriceById(id: string) {
    try {
      const url = `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${id}`
      const response = await fetch(url)
      const data = await response.json()

      if (Array.isArray(data.parsed)) {
        // Extract the latest price for the ID
        const updatedPrices: Record<string, number> = {}
        runInAction(() => {
          data.parsed.forEach((update: any) => {
            // Find the item based on the ID
            const item = this.items.find(
              (item) =>
                this.itemMap.get(update.id)?.attributes.base === item.name
            )
            if (item) {
              updatedPrices[update.id] =
                parseFloat(update.price.price) * Math.pow(10, update.price.expo)
              // Update item price with the fetched data
              item.currentPrice = updatedPrices[update.id]
              console.log("Updated item:", item)
            } else {
              console.log("Item not found for ID:", update.id)
            }
          })
        })

        return updatedPrices // Return updated prices
      } else {
        console.error("Invalid response format for specific ID:", data)
        return {}
      }
    } catch (error) {
      console.error("Failed to update price by ID:", error)
      return {}
    }
  }

  setFirstSelectedItem(item: Item | null) {
    this.firstSelectedItem = item
    this.updateInputValues()
  }

  setSecondSelectedItem(item: Item | null) {
    this.secondSelectedItem = item
    this.updateInputValues()
  }

  private updateInputValues() {
    if (this.firstSelectedItem && this.secondSelectedItem) {
      if (this.firstInputValue) {
        const value =
          parseFloat(this.firstInputValue) *
          (this.firstSelectedItem.currentPrice /
            this.secondSelectedItem.currentPrice)
        this.secondInputValue = value.toFixed(6).toString()
      } else {
        this.secondInputValue = ""
      }
      if (this.secondInputValue) {
        const value =
          parseFloat(this.secondInputValue) *
          (this.secondSelectedItem.currentPrice /
            this.firstSelectedItem.currentPrice)
        this.firstInputValue = value.toFixed(6).toString()
      } else {
        this.firstInputValue = ""
      }
    }
  }

  setFirstInputValue(value: string) {
    this.firstInputValue = value
    this.updateInputValues()
  }

  setSecondInputValue(value: string) {
    this.secondInputValue = value
    this.updateInputValues()
  }

  // PERFORMANCE: O(1) lookup using Map instead of O(n) array.find()
  private lookupItem(token: string): Item | undefined {
    if (token.startsWith("0x")) {
      return this.itemByAddress.get(token.toLowerCase())
    }
    return this.itemByName.get(token)
  }

  setPrice(token: string, price: number) {
    const item = this.lookupItem(token)

    if (item) {
      item.currentPrice = price
      // console.log("token set price", token, price, item.currentPrice);
    } else {
      console.warn(`Item with token ${token} not found.`)
    }
  }

  setPairPrice(token: string, price: bigint) {
    const item = this.lookupItem(token)

    if (item) {
      item.currentPrice = Number(price)
    } else {
      console.warn(`Item with token ${token} not found.`)
    }
  }

  getItem(token: string): Item | undefined {
    return this.lookupItem(token)
  }

  getItems(): Item[] {
    return this.items
  }
}

const priceStore = new PriceStore()
export default priceStore
