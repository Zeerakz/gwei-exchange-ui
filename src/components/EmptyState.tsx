"use client"

import { Wallet, CreditCard, List, History, FileText, Layers, Activity, type LucideIcon } from "lucide-react"
import { Button } from "./ui/button"

type IconType = 
  | "Wallet" 
  | "CreditCard" 
  | "List" 
  | "History" 
  | "FileText" 
  | "Layers"
  | "Activity"
  | LucideIcon

interface EmptyStateProps {
  title: string
  description: string
  icon?: IconType
  action?: {
    label: string
    onClick: () => void
  }
}

export function EmptyState({
  title,
  description,
  icon,
  action
}: EmptyStateProps) {
  const IconComponent = typeof icon === "string" ? 
    {
      "Wallet": Wallet,
      "CreditCard": CreditCard,
      "List": List,
      "History": History,
      "FileText": FileText,
      "Layers": Layers,
      "Activity": Activity
    }[icon] : 
    icon
  
  return (
    <div className="flex flex-col items-center justify-center px-8 py-4 text-center">
      {IconComponent && (
        <div className="flex items-center justify-center w-16 h-16 mb-4 rounded-full bg-muted">
          <IconComponent className="w-8 h-8 text-muted-foreground" />
        </div>
      )}
      <h3 className="mb-2 text-lg font-medium">{title}</h3>
      <p className="mb-6 text-sm text-muted-foreground">{description}</p>
      {action && (
        <Button variant="outline" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  )
}