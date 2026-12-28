// A terminal, static, for the homepage's "Developers propose from code" section (measurements from the design).

import { cn } from "@/lib/utils"

/** A terminal: each entry is a command and its result lines. */
export function Terminal({ title, entries, className }: { title?: string; entries: { command: string; out: string[]; check?: boolean; prompt?: string }[]; className?: string }) {
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-panel border bg-background font-mono text-terminal-sm md:text-sm md:leading-6", className)}>
      <div className="flex items-center gap-2 px-4 py-3 md:px-5 md:py-3.5">
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        {title && <span className="ms-1 text-xs text-muted-foreground">{title}</span>}
      </div>
      <div className="flex flex-col gap-5 px-4 pt-2 pb-8 md:px-6">
        {entries.map((e) => (
          <div key={e.command} className="flex flex-col gap-1">
            <span className="flex gap-2.5">
              <span className="text-muted-foreground">{e.prompt ?? "$"}</span>
              {e.command}
            </span>
            {e.out.map((o) => (
              <span key={o} className="flex gap-2.5 text-muted-foreground">
                {e.check && <span>✓</span>}
                {o}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
