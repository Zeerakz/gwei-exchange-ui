// actions/turnkey.ts
"use server"

import {
  ApiKeyStamper,
  DEFAULT_ETHEREUM_ACCOUNTS,
  TurnkeyServerClient,
} from "@turnkey/sdk-server"
import { decode, JwtPayload } from "jsonwebtoken"
import { Address, getAddress, parseEther } from "viem"

import {
  Account,
  Attestation,
  Email,
  OauthProviderParams,
  Wallet,
} from "@/types/turnkey"
import { siteConfig } from "@/config/site"
import { turnkeyConfig } from "@/config/turnkey"
import { getTurnkeyWalletClient } from "@/lib/web3"

import { getBalance, getTransactions } from "./web3"

const {
  TURNKEY_API_PUBLIC_KEY,
  TURNKEY_API_PRIVATE_KEY,
  TURNKEY_WARCHEST_API_PUBLIC_KEY,
  TURNKEY_WARCHEST_API_PRIVATE_KEY,
  TURNKEY_WARCHEST_ORGANIZATION_ID,
  WARCHEST_PRIVATE_KEY_ID,
} = process.env

const stamper = new ApiKeyStamper({
  apiPublicKey: TURNKEY_API_PUBLIC_KEY!,
  apiPrivateKey: TURNKEY_API_PRIVATE_KEY!,
})

const client = new TurnkeyServerClient({
  apiBaseUrl: turnkeyConfig.apiBaseUrl!,
  organizationId: turnkeyConfig.organizationId,
  stamper,
})

function decodeJwt(credential: string): JwtPayload | null {
  const decoded = decode(credential)

  if (decoded && typeof decoded === "object" && "email" in decoded) {
    return decoded as JwtPayload
  }

  return null
}

export const createUserSubOrg = async ({
  username,
  passkey,
  oauth,
}: {
  username: string
  passkey?: {
    challenge: string
    attestation: Attestation
  }
  oauth?: OauthProviderParams
}) => {
  // Validate username format (3-30 chars, alphanumeric + underscores)
  const usernameRegex = /^[a-zA-Z0-9_]{3,30}$/
  if (!usernameRegex.test(username)) {
    throw new Error('Username must be 3-30 characters long and contain only letters, numbers, and underscores')
  }
  const authenticators = passkey
    ? [
        {
          authenticatorName: "Passkey",
          challenge: passkey.challenge,
          attestation: passkey.attestation,
        },
      ]
    : []

  const oauthProviders = oauth
    ? [
        {
          providerName: oauth.providerName,
          oidcToken: oauth.oidcToken,
        },
      ]
    : []

  let userEmail: string | undefined = undefined
  
  // Only set email if logging in with OAuth
  if (oauth) {
    const decoded = decodeJwt(oauth.oidcToken)
    if (decoded?.email) {
      userEmail = decoded.email
    }
  }
  
  const subOrganizationName = `Sub Org - ${username}`
  const userName = username

  const subOrg = await client.createSubOrganization({
    organizationId: turnkeyConfig.organizationId,
    subOrganizationName,
    rootUsers: [
      {
        userName,
        userEmail: userEmail || `${username}@${turnkeyConfig.organizationId}.turnkey.io`, // Fallback email
        oauthProviders,
        authenticators,
        apiKeys: [],
      },
    ],
    rootQuorumThreshold: 1,
    wallet: {
      walletName: "Default Wallet",
      accounts: DEFAULT_ETHEREUM_ACCOUNTS,
    },
  })
  const userId = subOrg.rootUserIds?.[0]
  if (!userId) {
    throw new Error("No root user ID found")
  }
  const { user } = await client.getUser({
    organizationId: subOrg.subOrganizationId,
    userId,
  })

  return { subOrg, user }
}

export const oauth = async ({
  credential,
  publicKey,
  subOrgId,
}: {
  credential: string
  publicKey: string
  subOrgId: string
}) => {
  // v5.x: Use oauthLogin instead of oauth
  const oauthResponse = await client.oauthLogin({
    oidcToken: credential,
    publicKey,
    organizationId: subOrgId,
  })

  return {
    userId: oauthResponse.activity.votes?.[0]?.userId,
    session: oauthResponse.session,
    organizationId: subOrgId,
  }
}

const getMagicLinkTemplate = (action: string, email: string, method: string) =>
  `${siteConfig.url.base}/email-${action}?userEmail=${email}&continueWith=${method}&credentialBundle=%s`

export const initEmailAuth = async ({
  email,
  targetPublicKey,
}: {
  email: Email
  targetPublicKey: string
}) => {
  // This function is kept for backward compatibility
  // but will be deprecated in favor of username-based auth
  const username = email.split('@')[0] || email
  let organizationId = await getSubOrgIdByEmail(email as Email)

  if (!organizationId) {
    try {
      const { subOrg } = await createUserSubOrg({
        username,
      })
      organizationId = subOrg.subOrganizationId
    } catch (error) {
      // If username already exists, try to get the organization ID by email
      organizationId = await getSubOrgIdByEmail(email as Email)
      if (!organizationId) {
        throw error
      }
    }
  }

  const magicLinkTemplate = getMagicLinkTemplate("auth", email, "email")

  if (organizationId?.length) {
    const authResponse = await client.emailAuth({
      email,
      targetPublicKey,
      organizationId,
      emailCustomization: {
        appName: "GWEI Exchange",
        magicLinkTemplate,
      },
    })

    return authResponse
  }
}

type EmailParam = { email: Email }
type PublicKeyParam = { publicKey: string }
type UsernameParam = { username: string }
type OidcTokenParam = { oidcToken: string }

export async function getSubOrgId(param: EmailParam): Promise<string>
export async function getSubOrgId(param: PublicKeyParam): Promise<string>
export async function getSubOrgId(param: UsernameParam): Promise<string>
export async function getSubOrgId(param: OidcTokenParam): Promise<string>

export async function getSubOrgId(
  param: EmailParam | PublicKeyParam | UsernameParam | OidcTokenParam
): Promise<string> {
  let filterType: string
  let filterValue: string

  if ("email" in param) {
    filterType = "EMAIL"
    filterValue = param.email
  } else if ("publicKey" in param) {
    filterType = "PUBLIC_KEY"
    filterValue = param.publicKey
  } else if ("username" in param) {
    filterType = "USERNAME"
    filterValue = param.username
  } else if ("oidcToken" in param) {
    filterType = "OIDC_TOKEN"
    filterValue = param.oidcToken
  } else {
    throw new Error("Invalid parameter")
  }

  const { organizationIds } = await client.getSubOrgIds({
    organizationId: turnkeyConfig.organizationId,
    filterType,
    filterValue,
  })

  return organizationIds[0]
}

export const getSubOrgIdByEmail = async (email: Email) => {
  return getSubOrgId({ email })
}

export const getSubOrgIdByPublicKey = async (publicKey: string) => {
  return getSubOrgId({ publicKey })
}

export const getSubOrgIdByUsername = async (username: string) => {
  return getSubOrgId({ username })
}

export const getUser = async (userId: string, subOrgId: string) => {
  return client.getUser({
    organizationId: subOrgId,
    userId,
  })
}

export async function getWalletsWithAccounts(
  organizationId: string
): Promise<Wallet[]> {
  const { wallets } = await client.getWallets({
    organizationId,
  })

  return await Promise.all(
    wallets.map(async (wallet) => {
      const { accounts } = await client.getWalletAccounts({
        organizationId,
        walletId: wallet.walletId,
      })

      const accountsWithBalance: Account[] = await Promise.all(
        accounts.map(async (account) => {
          return {
            ...account,
            address: getAddress(account.address),
            balance: undefined,
          } as Account
        })
      )
      return { ...wallet, accounts: accountsWithBalance }
    })
  )
}

export const getWallet = async (
  walletId: string,
  organizationId: string
): Promise<Wallet> => {
  const [{ wallet }, accounts] = await Promise.all([
    client.getWallet({ walletId, organizationId }),
    client
      .getWalletAccounts({ walletId, organizationId })
      .then(({ accounts }) =>
        accounts.map((account) => {
          return {
            ...account,
            address: getAddress(account.address),
            balance: undefined,
          } as Account
        })
      ),
  ])

  return { ...wallet, accounts }
}

export const getAuthenticators = async (userId: string, subOrgId: string) => {
  const { authenticators } = await client.getAuthenticators({
    organizationId: subOrgId,
    userId,
  })
  return authenticators
}

export const getAuthenticator = async (
  authenticatorId: string,
  subOrgId: string
) => {
  const { authenticator } = await client.getAuthenticator({
    organizationId: subOrgId,
    authenticatorId,
  })
  return authenticator
}

const warchestStamper = new ApiKeyStamper({
  apiPublicKey: TURNKEY_WARCHEST_API_PUBLIC_KEY!,
  apiPrivateKey: TURNKEY_WARCHEST_API_PRIVATE_KEY!,
})

const warchestClient = new TurnkeyServerClient({
  apiBaseUrl: turnkeyConfig.apiBaseUrl!,
  organizationId: TURNKEY_WARCHEST_ORGANIZATION_ID!,
  stamper: warchestStamper,
})

export const fundWallet = async (address: Address) => {
  const value = parseEther("0.01")
  const { receivedTransactions } = await getTransactions(address)
  const balance = await getBalance(address)

  if (receivedTransactions.length >= 1) {
    return ""
  }

  const walletClient = await getTurnkeyWalletClient(
    warchestClient,
    WARCHEST_PRIVATE_KEY_ID!
  )

  const txHash = await walletClient.sendTransaction({
    to: address,
    value,
  })

  return txHash
}
