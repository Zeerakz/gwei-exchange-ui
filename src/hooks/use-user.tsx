import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { TurnkeyBrowserClient } from "@turnkey/sdk-browser"
import { useTurnkey } from "@turnkey/react-wallet-kit"

import { Email, User } from "@/types/turnkey"
import userStore from "@/stores/userStore"

export const useUser = () => {
  const { logout: turnkeyLogout, user: turnkeyUser } = useTurnkey()
  const router = useRouter()
  const [user, setUser] = useState<User | undefined>(undefined)

  useEffect(() => {
    if (turnkeyUser) {
      // In Turnkey v5.x, user object contains userEmail directly
      const userData: User = {
        userId: turnkeyUser.userId,
        username: turnkeyUser.userName,
        email: turnkeyUser.userEmail as Email,
      }

      setUser(userData)
      userStore.setUser({
        userId: userData.userId,
        username: userData.username,
        email: userData.email,
      })
    }
  }, [turnkeyUser])

  const logout = async () => {
    if (turnkeyLogout) {
      await turnkeyLogout()
      setUser(undefined)
      userStore.logout()
      // router.push("/")
    }
  }

  return { user, logout }
}
