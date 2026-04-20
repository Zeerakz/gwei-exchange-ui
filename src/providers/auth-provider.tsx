"use client"

import { createContext, ReactNode, useContext, useReducer, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { decode } from "jsonwebtoken"
import {
  createUserSubOrg,
  getSubOrgId,
  getSubOrgIdByEmail,
  getSubOrgIdByUsername,
  initEmailAuth,
  oauth,
} from "@/actions/turnkey"
import userStore from "@/stores/userStore"
import { googleLogout } from "@react-oauth/google"
import { setStorageValue, StorageKeys } from "@turnkey/sdk-browser"
import { useTurnkey } from "@turnkey/sdk-react"
import { uncompressRawPublicKey } from "@turnkey/crypto"
import { toHex } from "viem"

import { Email, ReadOnlySession, User } from "@/types/turnkey"
import { saveAccount } from "@/lib/saved-accounts"

export const loginResponseToUser = (loginResponse: {
  organizationId: string
  organizationName: string
  userId: string
  username: string
  session?: string
  sessionExpiry?: string
}): User => {
  const subOrganization = {
    organizationId: loginResponse.organizationId,
    organizationName: loginResponse.organizationName,
  }

  let readOnlySession: ReadOnlySession | undefined
  if (loginResponse.session) {
    readOnlySession = {
      session: loginResponse.session,
      sessionExpiry: Number(loginResponse.sessionExpiry),
    }
  }

  return {
    userId: loginResponse.userId,
    username: loginResponse.username,
    organization: subOrganization,
    readOnlySession,
  }
}

type AuthActionType =
  | { type: "PASSKEY"; payload: User }
  | { type: "INIT_EMAIL_AUTH" }
  | { type: "COMPLETE_EMAIL_AUTH"; payload: User }
  | { type: "EMAIL_RECOVERY"; payload: User }
  | { type: "WALLET_AUTH"; payload: User }
  | { type: "OAUTH"; payload: User }
  | { type: "LOADING"; payload: boolean }
  | { type: "ERROR"; payload: string }

interface AuthState {
  loading: boolean
  error: string
  user: User | null
}

const initialState: AuthState = {
  loading: false,
  error: "",
  user: null,
}

function authReducer(state: AuthState, action: AuthActionType): AuthState {
  switch (action.type) {
    case "LOADING":
      return { ...state, loading: action.payload }
    case "ERROR":
      return { ...state, error: action.payload, loading: false }
    case "INIT_EMAIL_AUTH":
      return { ...state, loading: false, error: "" }
    case "COMPLETE_EMAIL_AUTH":
      return { ...state, user: action.payload, loading: false, error: "" }
    case "PASSKEY":
    case "EMAIL_RECOVERY":
    case "WALLET_AUTH":
    case "OAUTH":
      return { ...state, user: action.payload, loading: false, error: "" }
    default:
      return state
  }
}

const AuthContext = createContext<{
  state: AuthState
  initEmailLogin: (email: Email) => Promise<void>
  completeEmailAuth: (params: {
    userEmail: string
    continueWith: string
    credentialBundle: string
  }) => Promise<void>
  loginWithPasskey: (email?: Email) => Promise<void>
  registerWithUsername: (username: string) => Promise<void>
  loginWithUsername: (username: string) => Promise<void>
  loginWithOAuth: (credential: string, providerName: string) => Promise<void>
  loginWithGoogle: (credential: string) => Promise<void>
  loginWithApple: (credential: string) => Promise<void>
  loginWithFacebook: (credential: string) => Promise<void>
  logout: () => Promise<void>
}>({
  state: initialState,
  initEmailLogin: async () => {},
  completeEmailAuth: async () => {},
  loginWithPasskey: async () => {},
  registerWithUsername: async () => {},
  loginWithUsername: async () => {},
  loginWithOAuth: async () => {},
  loginWithGoogle: async () => {},
  loginWithApple: async () => {},
  loginWithFacebook: async () => {},
  logout: async () => {},
})

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(authReducer, initialState)
  const router = useRouter()
  // ✅ v5.x: Use sdk-react for all operations
  const { turnkey, indexedDbClient, passkeyClient } = useTurnkey()

  const initEmailLogin = async (email: Email) => {
    dispatch({ type: "LOADING", payload: true })
    try {
      // ✅ v5.x: Get public key from indexedDbClient
      const publicKeyCompressed = await indexedDbClient?.getPublicKey()

      if (!publicKeyCompressed) {
        throw new Error("No public key found")
      }

      // ✅ v5.x: Uncompress the public key for server API
      const targetPublicKey = toHex(
        uncompressRawPublicKey(new Uint8Array(Buffer.from(publicKeyCompressed, "hex")))
      )

      const response = await initEmailAuth({
        email,
        targetPublicKey,
      })

      if (response) {
        dispatch({ type: "INIT_EMAIL_AUTH" })
        router.push(`/email-auth?userEmail=${encodeURIComponent(email)}`)
      }
    } catch (error: any) {
      dispatch({ type: "ERROR", payload: error.message })
    } finally {
      dispatch({ type: "LOADING", payload: false })
    }
  }

  const completeEmailAuth = async ({
    userEmail,
    continueWith,
    credentialBundle,
  }: {
    userEmail: string
    continueWith: string
    credentialBundle: string
  }) => {
    if (userEmail && continueWith === "email" && credentialBundle) {
      dispatch({ type: "LOADING", payload: true })

      try {
        // ✅ v5.x: In the new SDK, the credentialBundle is the OTP code
        // The email auth flow is different - you need to verify OTP and get a session
        // This requires server-side action updates to handle v5.x flow

        // For now, throwing an error to indicate this needs server-side refactor
        throw new Error(
          "Email auth flow needs server-side refactor for v5.x. " +
          "Please use passkey or OAuth login for now."
        )

        // The v5.x pattern would be:
        // 1. Call server action to verify OTP and get session
        // 2. Login with session: await indexedDbClient?.loginWithSession(session)
        // 3. Set user state

      } catch (error: any) {
        dispatch({ type: "ERROR", payload: error.message })
      } finally {
        dispatch({ type: "LOADING", payload: false })
      }
    }
  }

  const registerWithUsername = async (username: string) => {
    dispatch({ type: "LOADING", payload: true })

    try {
      if (!passkeyClient) {
        throw new Error("Passkey client is not initialized.")
      }

      // Generate user ID as ArrayBuffer
      const userIdArray = new Uint8Array(16)
      window.crypto.getRandomValues(userIdArray)

      const { encodedChallenge, attestation } =
        await passkeyClient.createUserPasskey({
          publicKey: {
            user: {
              id: userIdArray.buffer,
              name: username,
              displayName: username,
            },
          },
        })

      if (!encodedChallenge || !attestation) {
        throw new Error("Failed to create passkey. Please try again.")
      }

      const { subOrg, user } = await createUserSubOrg({
        username,
        passkey: {
          challenge: encodedChallenge,
          attestation,
        },
      })

      if (!subOrg || !user) {
        throw new Error("Failed to create user or organization.")
      }

      const org = {
        organizationId: subOrg.subOrganizationId,
        organizationName: "",
      }

      const currentUser: User = {
        userId: user.userId,
        username: user.userName,
        organization: org,
      }

      await setStorageValue(StorageKeys.CurrentUser, currentUser)

      userStore.setUser({
        userId: currentUser.userId,
        username: currentUser.username,
      })

      router.push("/market")
    } catch (error: any) {
      dispatch({ type: "ERROR", payload: error.message })
      console.error("Registration failed:", error)
      throw error
    } finally {
      dispatch({ type: "LOADING", payload: false })
    }
  }


  const loginWithUsername = async (username: string) => {
    dispatch({ type: "LOADING", payload: true })
    try {
      let subOrgId = await getSubOrgIdByUsername(username)
      let loginResponse

      if (!subOrgId) {
        const userIdArray = new Uint8Array(16)
        window.crypto.getRandomValues(userIdArray)

        const { encodedChallenge, attestation } =
          (await passkeyClient?.createUserPasskey({
            publicKey: {
              user: {
                id: userIdArray.buffer,
                name: username,
                displayName: username,
              },
            },
          })) || {}

        if (encodedChallenge && attestation) {
          await createUserSubOrg({
            username,
            passkey: {
              challenge: encodedChallenge,
              attestation,
            },
          })
        }
      }

      // ✅ v5.x: passkeyClient.login() works the same
      loginResponse = await passkeyClient?.login()

      if (loginResponse?.organizationId) {
        const userObj = loginResponseToUser(loginResponse)
        dispatch({
          type: "PASSKEY",
          payload: userObj,
        })
        userStore.setUser({
          userId: userObj.userId,
          username: userObj.username,
        })
        // Save account to localStorage for future logins
        const dummyEmail = `${username}@gwei.exchange` as Email
        saveAccount(dummyEmail, userObj.username)
        router.push("/market")
      }
    } catch (error: any) {
      dispatch({ type: "ERROR", payload: error.message })
      throw error
    } finally {
      dispatch({ type: "LOADING", payload: false })
    }
  }


  const loginWithPasskey = async (email?: Email) => {
    dispatch({ type: "LOADING", payload: true })
    try {
      if (!email) {
        throw new Error("Email is required for passkey login")
      }

      const subOrgId = await getSubOrgIdByEmail(email)

      if (!subOrgId?.length) {
        throw new Error("User not found. Please register first.")
      }

      // ✅ v5.x: passkeyClient.login() works the same
      const loginResponse = await passkeyClient?.login()
      if (loginResponse?.organizationId) {
        const userObj = loginResponseToUser(loginResponse)
        dispatch({
          type: "PASSKEY",
          payload: userObj,
        })
        userStore.setUser({
          userId: userObj.userId,
          username: userObj.username,
          email: email,
        })
        // Save account to localStorage for future logins
        saveAccount(email, userObj.username)
        router.push("/market")
      }
    } catch (error: any) {
      dispatch({ type: "ERROR", payload: error.message })
      throw error
    } finally {
      dispatch({ type: "LOADING", payload: false })
    }
  }

  const loginWithOAuth = async (credential: string, providerName: string) => {
    dispatch({ type: "LOADING", payload: true })
    try {
      // ✅ v5.x: Get compressed public key from indexedDbClient
      const publicKeyCompressed = await indexedDbClient?.getPublicKey()

      if (!publicKeyCompressed) {
        throw new Error("No public key found")
      }

      // ✅ v5.x: Uncompress for server API
      const publicKey = toHex(
        uncompressRawPublicKey(
          new Uint8Array(Buffer.from(publicKeyCompressed, "hex"))
        )
      ).replace("0x", "")

      // Determine if the user has a sub-organization associated with their OAuth token
      let subOrgId = await getSubOrgId({ oidcToken: credential })

      if (!subOrgId) {
        // User does not have a sub-organization associated with their OAuth token
        // Create a new sub-organization for the user
        const decoded = typeof credential === 'string' ? decode(credential) : null
        const email = decoded && typeof decoded === 'object' && 'email' in decoded
          ? (decoded as { email: string }).email
          : null
        const username = email ? email.split('@')[0] : `user_${Math.random().toString(36).substring(2, 10)}`

        const { subOrg } = await createUserSubOrg({
          username,
          oauth: {
            oidcToken: credential,
            providerName,
          },
        })
        subOrgId = subOrg.subOrganizationId
      }

      // ✅ v5.x: Use compressed public key for oauth server action
      // Note: You need to use the compressed public key here because when the
      // indexedDbClient stamps the request and the key is compared in the backend it expects the compressed version
      const oauthResponse = await oauth({
        credential,
        publicKey: publicKeyCompressed,
        subOrgId,
      })

      // ✅ v5.x: Login with session directly
      await indexedDbClient?.loginWithSession(oauthResponse.session)

      router.push("/market")
    } catch (error: any) {
      dispatch({ type: "ERROR", payload: error.message })
    } finally {
      dispatch({ type: "LOADING", payload: false })
    }
  }

  const loginWithGoogle = async (credential: string) => {
    await loginWithOAuth(credential, "Google Auth - Embedded Wallet")
  }

  const loginWithApple = async (credential: string) => {
    await loginWithOAuth(credential, "Apple Auth - Embedded Wallet")
  }

  const loginWithFacebook = async (credential: string) => {
    await loginWithOAuth(credential, "Facebook Auth - Embedded Wallet")
  }

  const logout = async () => {
    try {
      // ✅ v5.x: Use turnkey.logout() instead of logoutUser()
      await turnkey?.logout()
    } catch (error) {
      // Ignore "no active session" errors - user might already be logged out
      console.log("Logout error (can be ignored):", error)
    }
    // ✅ v5.x: Clear indexedDb storage
    await indexedDbClient?.clear()
    googleLogout()
    userStore.logout()
    router.push("/")
  }

  return (
    <AuthContext.Provider
      value={{
        state,
        initEmailLogin,
        completeEmailAuth,
        loginWithPasskey,
        loginWithOAuth,
        loginWithGoogle,
        loginWithApple,
        loginWithFacebook,
        registerWithUsername,
        loginWithUsername,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
