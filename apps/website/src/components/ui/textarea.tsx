import * as React from "react"
import { cn } from "@/lib/cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-textarea-min-height w-full rounded-textarea-radius border-textarea-border-width border-textarea-border bg-transparent px-textarea-padding-x py-textarea-padding-y text-base transition-colors outline-none placeholder:text-textarea-placeholder focus-visible:border-textarea-border-focus focus-visible:ring-textarea-focus-ring-width focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-textarea-border-invalid aria-invalid:ring-textarea-invalid-ring-width aria-invalid:ring-destructive/20 md:text-textarea-font-size md:leading-textarea-leading-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
