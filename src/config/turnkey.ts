import { TurnkeyProviderConfig } from "@turnkey/react-wallet-kit"
import { env } from "@/env.mjs"

const {
  NEXT_PUBLIC_ORGANIZATION_ID,
  NEXT_PUBLIC_BASE_URL,
  NEXT_PUBLIC_AUTH_PROXY_URL,
  NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID,
  NEXT_PUBLIC_APPLE_OAUTH_CLIENT_ID,
  NEXT_PUBLIC_FACEBOOK_CLIENT_ID,
  NEXT_PUBLIC_DISCORD_CLIENT_ID,
  NEXT_PUBLIC_AUTH_PROXY_ID,
  NEXT_PUBLIC_APP_URL,
} = env

export const customWallet = {
  walletName: "Gwei Exchange Wallet",
  walletAccounts: [
    {
      curve: "CURVE_SECP256K1" as const,
      pathFormat: "PATH_FORMAT_BIP32" as const,
      path: `m/44'/60'/0'/0/0`,
      addressFormat: "ADDRESS_FORMAT_ETHEREUM" as const,
    },
  ],
}

// OAuth Redirect URI Configuration
// NOTE: In production build (pnpm start), OAuth will redirect to NEXT_PUBLIC_APP_URL
// For local testing, always use: pnpm run dev (development mode)
// IMPORTANT: Must match EXACTLY what's registered in Apple/Google Developer Console
const isDevelopment = process.env.NODE_ENV === 'development'
const oauthRedirectUri = isDevelopment
  ? 'http://localhost:3000'
  : NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export const turnkeyConfig: TurnkeyProviderConfig = {
  organizationId: NEXT_PUBLIC_ORGANIZATION_ID,
  authProxyConfigId: NEXT_PUBLIC_AUTH_PROXY_ID,
  authProxyUrl: NEXT_PUBLIC_AUTH_PROXY_URL,
  apiBaseUrl: NEXT_PUBLIC_BASE_URL || "https://api.turnkey.com",
  auth: {
    autoRefreshSession: true,
    oauthConfig: {
      oauthRedirectUri,
      googleClientId: NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID,
      appleClientId: NEXT_PUBLIC_APPLE_OAUTH_CLIENT_ID,
      facebookClientId: NEXT_PUBLIC_FACEBOOK_CLIENT_ID,
      discordClientId: NEXT_PUBLIC_DISCORD_CLIENT_ID,
    },
    createSuborgParams: {
      passkeyAuth: {
        userName: "Gwei Exchange User",
        passkeyName: "Gwei Exchange Passkey",
        customWallet,
      },
      emailOtpAuth: {
        userName: "Gwei Exchange User",
        customWallet,
      },
      oauth: {
        userName: "Gwei Exchange User",
        customWallet,
      },
    },
  },
}

export const turnkeyConfigNoAutoRefresh: TurnkeyProviderConfig = {
  ...turnkeyConfig,
  auth: {
    ...turnkeyConfig.auth,
    autoRefreshSession: false,
  },
}

// iFrame configurations for import/export wallet functionality
export const iframeConfig = {
  import: {
    iframeUrl: "https://auth.turnkey.com/import",
    iframeContainerId: "import-iframe-container",
    iframeElementId: "import-iframe",
  },
  export: {
    iframeUrl: "https://auth.turnkey.com/export",
    iframeContainerId: "export-iframe-container",
    iframeElementId: "export-iframe",
  },
}
