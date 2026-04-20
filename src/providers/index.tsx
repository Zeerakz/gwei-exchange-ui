"use client"

import { TurnkeyProvider } from "@turnkey/react-wallet-kit"

import { turnkeyConfig } from "@/config/turnkey"

import { AuthProvider } from "./auth-provider"
import { ThemeProvider } from "./theme-provider"

export const Providers: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ThemeProvider
    attribute="class"
    defaultTheme="dark"
    enableSystem
    disableTransitionOnChange
  >
    <TurnkeyProvider
      config={turnkeyConfig}
      callbacks={{
        onSessionExpired: () => {
          console.log("Turnkey session expired. Please log in again.")
        },
      }}
    >
      <AuthProvider> {children}</AuthProvider>
    </TurnkeyProvider>
  </ThemeProvider>
)
