import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          " border-input bg-card2 hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-card3 text-white hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-gray-300 underline-offset-4 hover:underline",
        primaryOutline:
          "border-blue-600 text-blue-600 hover:bg-blue-500 hover:text-white bg-blue-600/20", // blue
        dangerOutline:
          "border-red-600 text-red-600 hover:bg-red-500 hover:text-white bg-red-600/20", // red
        secondaryOutline:
          "border-gray-600 text-gray-600 hover:bg-gray-500 hover:text-white bg-gray-600/20", // gray
        warningOutline:
          "border-yellow-600 text-yellow-600 hover:bg-yellow-500 hover:text-white bg-yellow-600/20", // yellow
        successOutline:
          "border-green-600 text-green-600 hover:bg-green-500 hover:text-white bg-green-600/20 ", // green
      },
      size: {
        default: "h-8 px-2 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
