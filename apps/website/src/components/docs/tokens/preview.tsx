"use client"

import type { CSSProperties, ReactNode } from "react"

/**
 * The registered preview adapters' samples with preview variables scoped to this container only;
 * the website's global theme is never changed. Variables come from authorized code mappings.
 */
export function ScopedPreview({ variables, dark, children }: { variables: Record<string, string>; dark: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div data-preview="configuration" className={`${dark ? "dark " : ""}flex flex-wrap items-center gap-2 rounded-lg border bg-background p-6 text-foreground`} style={variables as CSSProperties}>
        {children}
      </div>
      <p className="text-xs text-muted-foreground">
        Previews set {Object.keys(variables).length} CSS variables from the code mappings on this container only. They show token values, not
        another upstream style; <code>dark:</code> utility variants follow the site theme.
      </p>
    </div>
  )
}
