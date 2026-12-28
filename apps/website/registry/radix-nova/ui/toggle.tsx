"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/cn"
import { Toggle as TogglePrimitive } from "radix-ui"

const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center gap-toggle-gap rounded-toggle-radius text-toggle-font-size leading-5 font-toggle-font-weight whitespace-nowrap transition-all outline-none hover:bg-toggle-hover-bg hover:text-toggle-fg focus-visible:border-ring focus-visible:ring-toggle-ring-width focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-toggle-invalid-border aria-invalid:ring-destructive/20 aria-pressed:bg-toggle-on-bg data-[state=on]:bg-toggle-on-bg dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-toggle-icon-size",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline: "border-toggle-border-width border-toggle-outline-border bg-transparent hover:bg-toggle-hover-bg",
      },
      size: {
        default:
          "h-toggle-height-default min-w-8 ps-toggle-padding-start pe-toggle-padding-end has-data-[icon=inline-end]:pe-toggle-padding-end-icon has-data-[icon=inline-start]:ps-toggle-padding-start-icon",
        sm: "h-toggle-height-sm min-w-7 rounded-toggle-radius-sm ps-toggle-padding-start pe-toggle-padding-end text-[0.8rem] has-data-[icon=inline-end]:pe-toggle-padding-end-icon-sm has-data-[icon=inline-start]:ps-toggle-padding-start-icon-sm [&_svg:not([class*='size-'])]:size-toggle-icon-size-sm",
        lg: "h-toggle-height-lg min-w-9 ps-toggle-padding-start pe-toggle-padding-end has-data-[icon=inline-end]:pe-toggle-padding-end-icon has-data-[icon=inline-start]:ps-toggle-padding-start-icon",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> &
  VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
