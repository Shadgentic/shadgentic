import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-button-radius border-button-border-width border-transparent bg-clip-padding text-button-text-sm leading-button-leading-sm font-button-font-weight whitespace-nowrap transition-all outline-none select-none focus-visible:border-button-focus-border focus-visible:ring-button-ring-width focus-visible:ring-button-focus-ring active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-button-invalid-border aria-invalid:ring-button-ring-width aria-invalid:ring-destructive/20 dark:aria-invalid:border-button-invalid-border dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-button-icon-size-default",
  {
    variants: {
      variant: {
        default: "bg-button-default-bg text-button-default-fg hover:bg-button-default-bg-hover",
        outline:
          "border-button-outline-border bg-button-outline-bg hover:bg-button-outline-bg-hover hover:text-button-outline-fg-hover aria-expanded:bg-muted aria-expanded:text-foreground dark:border-button-outline-border dark:bg-button-outline-bg dark:hover:bg-button-outline-bg-hover",
        secondary:
          "bg-button-secondary-bg text-button-secondary-fg hover:bg-button-secondary-bg-hover aria-expanded:bg-button-secondary-bg aria-expanded:text-button-secondary-fg",
        ghost:
          "bg-button-ghost-bg hover:bg-button-ghost-bg-hover hover:text-button-ghost-fg-hover aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-button-ghost-bg-hover",
        destructive:
          "bg-button-destructive-bg text-button-destructive-fg hover:bg-button-destructive-bg-hover focus-visible:border-button-destructive-focus-border focus-visible:ring-button-destructive-focus-ring dark:bg-button-destructive-bg dark:hover:bg-button-destructive-bg-hover dark:focus-visible:ring-button-destructive-focus-ring",
        link: "bg-button-link-bg text-button-link-fg underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-button-height-default gap-button-gap-default px-button-padding-x-default has-data-[icon=inline-end]:pe-button-padding-x-icon-default has-data-[icon=inline-start]:ps-button-padding-x-icon-default",
        xs: "h-button-height-xs gap-button-gap-xs rounded-button-radius-xs px-button-padding-x-xs text-button-text-xs leading-button-leading-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pe-button-padding-x-icon-xs has-data-[icon=inline-start]:ps-button-padding-x-icon-xs [&_svg:not([class*='size-'])]:size-button-icon-size-xs",
        sm: "h-button-height-sm gap-button-gap-sm rounded-button-radius-sm px-button-padding-x-sm text-button-font-size-sm in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pe-button-padding-x-icon-sm has-data-[icon=inline-start]:ps-button-padding-x-icon-sm [&_svg:not([class*='size-'])]:size-button-icon-size-sm",
        lg: "h-button-height-lg gap-button-gap-default px-button-padding-x-lg has-data-[icon=inline-end]:pe-button-padding-x-icon-lg has-data-[icon=inline-start]:ps-button-padding-x-icon-lg [&_svg:not([class*='size-'])]:size-button-icon-size-lg",
        icon: "w-button-height-default h-button-height-default",
        "icon-xs":
          "w-button-height-xs h-button-height-xs rounded-button-radius-xs in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-button-icon-size-xs",
        "icon-sm":
          "w-button-height-sm h-button-height-sm rounded-button-radius-sm in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-button-icon-size-icon-sm",
        "icon-lg": "w-button-height-lg h-button-height-lg [&_svg:not([class*='size-'])]:size-button-icon-size-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
