import { TurnkeyApiTypes, type TurnkeyClient } from "@turnkey/http"
import { Address } from "viem"

export type Attestation = TurnkeyApiTypes["v1Attestation"]

export type Email = `${string}@${string}.${string}`

export type Account = Omit<
  TurnkeyApiTypes["v1GetWalletAccountsResponse"]["accounts"][number],
  "address"
> & {
  address: Address
  balance: bigint | undefined
}
export type Wallet =
  TurnkeyApiTypes["v1GetWalletsResponse"]["wallets"][number] & {
    accounts: Account[]
  }

export type User = {
  userId: string
  username: string
  email?: Email
  organization?: {
    organizationId: string
    organizationName: string
  }
  readOnlySession?: ReadOnlySession
}

export type Authenticator =
  TurnkeyApiTypes["v1GetAuthenticatorsResponse"]["authenticators"][number]

export type PreferredWallet = {
  userId: string
  walletId: string
}

export interface ReadOnlySession {
  session: string
  sessionExpiry: number
}

export type OauthProviderParams = TurnkeyApiTypes["v1OauthProviderParams"]
