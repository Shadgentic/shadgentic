"use client"

import * as React from "react"
import { cn } from "@/lib/cn"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("grid w-full gap-radio-group-gap", className)}
      {...props}
    />
  )
}

function RadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "group/radio-group-item peer relative flex aspect-square w-radio-size h-radio-size shrink-0 rounded-radio-radius border-radio-border-width border-radio-border outline-none group-has-[:focus-visible]/field-label:ring-0 group-has-[:focus-visible]/field-label:not-data-checked:border-input after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-radio-group-focus-ring-width focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-radio-group-invalid-ring-width aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-radio-checked-border dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:border-radio-checked-border data-checked:bg-radio-checked-bg data-checked:text-primary-foreground group-has-[:focus-visible]/field-label:data-checked:border-radio-checked-border dark:data-checked:bg-radio-checked-bg",
        className
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="flex size-4 items-center justify-center"
      >
        <span className="absolute top-1/2 left-1/2 w-radio-group-dot-size h-radio-group-dot-height -translate-x-1/2 -translate-y-1/2 rounded-radio-radius bg-radio-indicator" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  )
}

export { RadioGroup, RadioGroupItem }
