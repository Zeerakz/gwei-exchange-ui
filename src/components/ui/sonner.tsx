"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "dark" } = useTheme()

  return (
    <Sonner position="bottom-right" 
      theme={theme as ToasterProps["theme"]}
      expand={true}
      className="toaster flex flex-col items-end space-y-2 capitalize"
      toastOptions={{
        classNames: {
          toast: "max-w-xs w-full bg-card2 text-foreground shadow-lg rounded-lg border border-border",
          description: "capitalize text-sm text-muted-foreground",
          actionButton: "bg-primary text-primary-foreground",
          cancelButton: "bg-muted text-muted-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
