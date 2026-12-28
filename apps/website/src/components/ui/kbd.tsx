import { cn } from "@/lib/cn"

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "pointer-events-none inline-flex h-kbd-height w-fit min-w-5 items-center justify-center gap-1 rounded-kbd-radius bg-kbd-bg px-kbd-pad-x font-sans text-kbd-font-size leading-4 font-medium text-kbd-fg select-none in-data-[slot=tooltip-content]:bg-tooltip-kbd-bg in-data-[slot=tooltip-content]:text-tooltip-kbd-fg [&_svg:not([class*='size-'])]:size-3",
        className
      )}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  )
}

export { Kbd, KbdGroup }
