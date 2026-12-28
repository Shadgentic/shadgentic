// cn knows the design system's named utilities (components read their tokens): a token font size or
// border width survives a color class on the same element, and a later override of the same kind still
// wins. THEME_NAMES must match the stylesheet's @theme (packages/sync/scripts/connect-tokens.ts --names).

import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { cn } from "@/lib/cn"
import { THEME_NAMES } from "@/lib/theme-names"

describe("cn with the design system's theme names", () => {
  it("keeps a token size or width next to a color, and lets the later class of one kind win", () => {
    expect(cn("border-accordion-border-width border-transparent")).toBe("border-accordion-border-width border-transparent")
    expect(cn("text-hover-card-text-sm leading-5 text-hover-card-fg")).toBe("text-hover-card-text-sm leading-5 text-hover-card-fg")
    expect(cn("border-checkbox-border-width border-checkbox-border")).toBe("border-checkbox-border-width border-checkbox-border")
    expect(cn("rounded-lg rounded-accordion-trigger-radius")).toBe("rounded-accordion-trigger-radius")
    expect(cn("text-sm", "text-hover-card-text-sm")).toBe("text-hover-card-text-sm")
    expect(cn("border-b-accordion-border-width", "border-b-0")).toBe("border-b-0")
  })

  it("lists exactly the stylesheet's @theme names", () => {
    const css = readFileSync(fileURLToPath(new URL("../src/app/globals.css", import.meta.url)), "utf8")
    const theme = /@theme inline \{([^}]*)\}/.exec(css)![1]!
    const names: Record<string, string[]> = Object.fromEntries(Object.keys(THEME_NAMES).map((k) => [k, []]))
    for (const m of theme.matchAll(/^\s*--(spacing|radius|text|leading|font-weight|border-width|ring-width|opacity)-([a-z0-9]+(?:-[a-z0-9]+)*):/gm)) names[m[1]!]!.push(m[2]!)
    for (const k of Object.keys(names)) names[k] = [...new Set(names[k])].sort()
    expect(THEME_NAMES).toEqual(names)
  })

  it("drops no class from a component's class strings that use the design system's utilities", () => {
    const dir = fileURLToPath(new URL("../src/components/ui/", import.meta.url))
    const names = new Set(Object.values(THEME_NAMES).flat())
    const dropped: string[] = []
    let checked = 0
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".tsx"))) {
      const text = readFileSync(dir + f, "utf8")
      if (!text.includes('from "@/lib/cn"')) continue
      for (const [, list] of text.matchAll(/"([^"\n]*\s[^"\n]*)"/g)) {
        const classes = list!.split(/\s+/).filter(Boolean)
        if (!classes.some((c) => [...names].some((n) => c.endsWith(`-${n}`)))) continue
        checked++
        const kept = new Set(cn(list).split(/\s+/))
        for (const c of classes) if (!kept.has(c)) dropped.push(`${f}: ${c}`)
      }
    }
    expect(checked).toBeGreaterThan(20)
    expect(dropped).toEqual([])
  })

  it("uses no component utility the stylesheet doesn't define", () => {
    const dir = fileURLToPath(new URL("../src/components/ui/", import.meta.url))
    const css = readFileSync(fileURLToPath(new URL("../src/app/globals.css", import.meta.url)), "utf8")
    const defined = new Set([...(/@theme inline \{([^}]*)\}/.exec(css)![1]!).matchAll(/^\s*--(?:border-width|ring-width|font-weight|spacing|radius|leading|opacity|color|text|font)-((?:[a-z0-9]+-)*[a-z0-9]+):/gm)].map((m) => m[1]!))
    const files = readdirSync(dir).filter((n) => n.endsWith(".tsx"))
    const slugs = [...files.map((n) => n.replace(/\.tsx$/, "")), "otp", "menu", "radio"]
    const missing: string[] = []
    for (const f of files) {
      const text = readFileSync(dir + f, "utf8")
      if (!text.includes('from "@/lib/cn"')) continue
      const utility = /(?:^|[\s"':])-?(?:bg|text|border(?:-[tbxyse])?|ring|rounded(?:-[a-z]{1,2})?|p[xytbse]?|gap(?:-[xy])?|min-h|h|w|size|leading|font|opacity|translate-y)-([a-z0-9]+(?:-[a-z0-9]+)*)(?=[\s"'])/g
      for (const [, name] of text.matchAll(utility)) if (slugs.some((s) => name!.startsWith(`${s}-`)) && !defined.has(name!)) missing.push(`${f}: ${name}`)
    }
    expect([...new Set(missing)]).toEqual([])
  })
})
