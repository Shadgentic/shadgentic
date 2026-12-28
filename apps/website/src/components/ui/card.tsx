import * as React from "react"
import { cn } from "@/lib/cn"

function Card({
  className,
  size = "default",
  ...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm" }) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn(
        "group/card flex flex-col gap-card-spacing overflow-hidden rounded-card-radius bg-card-bg py-card-spacing text-card-content-font-size leading-card-leading-sm text-card-fg ring-card-border-width ring-card-ring has-data-[slot=card-footer]:pb-card-padding-bottom-footer has-[>img:first-child]:pt-0 data-[size=sm]:gap-card-spacing-sm data-[size=sm]:py-card-spacing-sm data-[size=sm]:has-data-[slot=card-footer]:pb-card-padding-bottom-footer-sm data-[size=sm]:has-[>img:first-child]:pt-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "group/card-header @container/card-header grid auto-rows-min items-start gap-card-header-gap rounded-t-xl px-card-spacing group-data-[size=sm]/card:px-card-spacing-sm has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-card-spacing group-data-[size=sm]/card:[.border-b]:pb-card-spacing-sm",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "text-card-text-base leading-card-title-line-height font-card-title-font-weight text-card-title group-data-[size=sm]/card:text-card-text-sm",
        className
      )}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-card-description-font-size leading-card-leading-sm text-card-description", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-card-spacing group-data-[size=sm]/card:px-card-spacing-sm", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center rounded-b-xl border-t-card-border-width border-card-border bg-card-footer-bg p-card-spacing group-data-[size=sm]/card:p-card-spacing-sm",
        className
      )}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
