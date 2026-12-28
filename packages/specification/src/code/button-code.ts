// Code side of Button parity: the pinned upstream buttonVariants configuration (read
// statically from the locked button.tsx), class lists built with the installed cva and cn,
// compiled by the installed Tailwind compiler, and evaluated per element state.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { extractCvaConfigs, type CvaConfig } from "@shadgentic/upstream"
import type { CodeState } from "./cascade.ts"
import { codeTools, componentCode, type EvaluationStats } from "./component-code.ts"
import type { Evaluated } from "./values.ts"

export type { EvaluationStats } from "./component-code.ts"

export const BUTTON_SOURCE = "apps/website/src/components/ui/button.tsx"

export interface ButtonCode {
  config: CvaConfig
  classesFor: (variant: string, size: string) => string[]
  /** Canonical (part, property) → evaluated code value, or undefined when the code sets nothing. */
  properties: (variant: string, size: string, state: CodeState) => Map<string, Evaluated | undefined>
  /**
   * A memoized evaluator for one verification execution: equal to `properties` for every input.
   * Evaluations are reused only when the class list, the exact set of applicable rules, size,
   * color mode, direction and icon slots are all equal.
   */
  evaluator: (stats?: EvaluationStats) => { properties: ButtonCode["properties"] }
  unsupportedSelectors: string[]
  candidates: string[]
}

/** Canonical style properties and the CSS that realizes them. */
export const CODE_PROPERTIES = [
  "background-color",
  "foreground-color",
  "border-color",
  "border-width",
  "radius",
  "height",
  "width",
  "padding-inline-start",
  "padding-inline-end",
  "gap",
  "font-size",
  "line-height",
  "font-weight",
  "opacity",
  "translate-y",
  "text-decoration",
  "text-underline-offset",
  "ring-width",
  "ring-color",
  "pointer-events",
  "icon-size",
] as const

export async function loadButtonCode(repo: string): Promise<ButtonCode> {
  const source = readFileSync(join(repo, BUTTON_SOURCE), "utf8")
  const configs = extractCvaConfigs(BUTTON_SOURCE, source)
  const config = configs?.find((c) => c.name === "buttonVariants")
  if (!config) throw new Error("buttonVariants cannot be read statically from the pinned source")
  const { cva, cn } = codeTools(repo)
  const variants = cva(config.base, { variants: config.variants, defaultVariants: config.defaultVariants })
  // Button renders className={cn(buttonVariants({ variant, size, className }))}.
  const classesFor = (variant: string, size: string) => cn(variants({ variant, size })).split(/\s+/).filter(Boolean)
  const lists = Object.keys(config.variants.variant!).flatMap((v) => Object.keys(config.variants.size!).map((s) => classesFor(v, s)))
  const code = await componentCode(repo, lists, (declarations, state, ev, size, set) => {
    // Icon-only sizes: the icon is the content; [&_svg] sizing applies to it.
    set("part.icon", "icon-size", size.startsWith("icon") ? ev(declarations.icon.get("width")) : undefined)
    for (const part of ["part.icon-start", "part.icon-end"]) {
      const present = part === "part.icon-start" ? state.iconStart : state.iconEnd
      set(part, "icon-size", present ? ev(declarations.icon.get("width")) : undefined)
    }
  })
  const properties = (variant: string, size: string, state: CodeState) => code.properties(classesFor(variant, size), state, size)
  // Class lists are computed once per variant and size; the shared evaluator keys on the list itself.
  const evaluator = (stats?: EvaluationStats) => {
    const e = code.evaluator(stats)
    const lists = new Map<string, string[]>()
    return {
      properties(variant: string, size: string, state: CodeState) {
        const vs = `${variant}\u0000${size}`
        let classes = lists.get(vs)
        if (!classes) lists.set(vs, (classes = classesFor(variant, size)))
        return e.properties(classes, state, size)
      },
    }
  }
  return { config, classesFor, properties, evaluator, unsupportedSelectors: code.unsupportedSelectors, candidates: code.candidates }
}
