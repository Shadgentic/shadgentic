"use client"

import * as React from "react"
import { cn } from "@/lib/cn"
import { Switch as SwitchPrimitive } from "radix-ui"

function Switch({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch relative inline-flex shrink-0 items-center rounded-switch-radius border-switch-border-width border-transparent transition-all outline-none group-has-[:focus-visible]/field-label:border-transparent group-has-[:focus-visible]/field-label:ring-0 after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-switch-border-focus focus-visible:ring-switch-focus-ring-width focus-visible:ring-ring/50 aria-invalid:border-switch-border-invalid aria-invalid:ring-switch-invalid-ring-width aria-invalid:ring-destructive/20 data-[size=default]:h-switch-default-height data-[size=default]:w-switch-default-width data-[size=sm]:h-switch-sm-height data-[size=sm]:w-switch-sm-width dark:aria-invalid:ring-destructive/40 data-checked:bg-switch-track-on data-unchecked:bg-switch-track-off data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block rounded-switch-radius bg-switch-thumb data-checked:bg-switch-thumb-on ring-0 transition-transform group-data-[size=default]/switch:w-switch-default-thumb-size group-data-[size=default]/switch:h-switch-thumb-height group-data-[size=sm]/switch:w-switch-sm-thumb-size group-data-[size=sm]/switch:h-switch-thumb-height-sm group-data-[size=default]/switch:data-checked:translate-x-switch-default-thumb-offset group-data-[size=default]/switch:data-checked:rtl:-translate-x-switch-default-thumb-offset group-data-[size=sm]/switch:data-checked:translate-x-switch-sm-thumb-offset group-data-[size=sm]/switch:data-checked:rtl:-translate-x-switch-sm-thumb-offset dark:data-checked:bg-switch-thumb-on group-data-[size=default]/switch:data-unchecked:translate-x-0 group-data-[size=sm]/switch:data-unchecked:translate-x-0 dark:data-unchecked:bg-switch-thumb"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
