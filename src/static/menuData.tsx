// menuData.tsx
export interface SubMenuItem {
  key: string
  text: string
}

export interface MenuItem {
  key: string
  text: string
  items: SubMenuItem[]
}

// WMON Token Address - Monad Mainnet
const WMON_ADDRESS = "0x3bd359C1119dA7Da1D913D1C4D2B7c461115433A"

export const subMenuItems: MenuItem[] = [
  {
    key: `spot?address=${WMON_ADDRESS}`,
    text: "Trade",
    items: [
      { key: `spot?address=${WMON_ADDRESS}`, text: "Spot" },
      { key: "limit-order", text: "Limit Order" },
      { key: "bridge", text: "Bridge" },
    ],
  },
  {
    key: "market",
    text: "Market",
    items: [
      { key: "standard-pools", text: "Standard Pools" },
      { key: "concentrated-pools", text: "Concentrated Pools" },
      { key: "automated-pools", text: "AMM Pools" },
      // { key: "multi-token-pools", text: "Multi Pools" },
    ],
  },
  {
    key: "lend-market",
    text: "Lending",
    items: [
      // { key: "borrow", text: "Borrow" },
      { key: "market", text: "Market" },
    ],
  },
  {
    key: "portfolio",
    text: "Portfolio",
    items: [
      { key: "position-overview", text: "Positions Overview" },
      { key: "portfolio-balance", text: "Portfolio Balance" },
      { key: "transaction-history", text: "Transaction History" },
    ],
  },
  // {
  //   key: "home",
  //   text: "Home",
  //   items: [
  //     { key: "dashboard", text: "Dashboard" },
  //     { key: "account", text: "Account" },
  //     { key: "testing-area", text: "Testing Area" },
  //   ],
  // },
]
