import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@/lib/cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-input-height w-full min-w-0 rounded-input-radius border-input-border-width border-input-border bg-transparent px-input-padding-x py-input-padding-y text-base transition-colors outline-none file:inline-flex file:h-input-file-height file:border-0 file:bg-transparent file:text-input-file-font-size file:leading-5 file:font-medium file:text-input-fg placeholder:text-input-placeholder focus-visible:border-input-border-focus focus-visible:ring-input-focus-ring-width focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-input-field-border-invalid aria-invalid:ring-input-invalid-ring-width aria-invalid:ring-destructive/20 md:text-input-font-size md:leading-input-leading-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-input-field-border-invalid dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
