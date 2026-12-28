// Badge parity adapters: the pinned upstream badge.tsx (badgeVariants, read statically, built
// with the installed cva and cn) and the read-only Figma Badge set. No Button interaction
// assumptions: Badge has no size, disabled or pressed state. `[a]:hover` rules apply only when
// Badge renders an anchor (render prop); that rendering is deferred.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { extractCvaConfigs } from "@shadgentic/upstream"
import { codeTools, componentCode, type ComponentCode } from "../code/component-code.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const BADGE_SOURCE = "apps/website/src/components/ui/badge.tsx"
const ROOT = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "padding-inline-start", "padding-inline-end", "padding-block", "gap", "font-size", "line-height", "font-weight", "text-decoration", "text-underline-offset", "ring-width", "ring-color"]
const PROPERTIES: [string, string][] = [...ROOT.map((p) => ["part.root", p] as [string, string]), ["part.icon-start", "icon-size"], ["part.icon-end", "icon-size"]]

export async function loadBadgeCode(repo: string): Promise<ComponentCode & { classesFor: (variant: string) => string[]; variants: string[] }> {
  const source = readFileSync(join(repo, BADGE_SOURCE), "utf8")
  const config = extractCvaConfigs(BADGE_SOURCE, source)?.find((c) => c.name === "badgeVariants")
  if (!config) throw new Error("badgeVariants cannot be read statically from the pinned source")
  const { cva, cn } = codeTools(repo)
  const build = cva(config.base, { variants: config.variants, defaultVariants: config.defaultVariants })
  // Badge renders className={cn(badgeVariants({ variant }), className)}.
  const lists = new Map(Object.keys(config.variants.variant!).map((v) => [v, cn(build({ variant: v })).split(/\s+/).filter(Boolean)]))
  const code = await componentCode(repo, [...lists.values()], (declarations, state, ev, _extra, set) => {
    // [&>svg]:size-3! sizes every direct svg child.
    set("part.icon-start", "icon-size", state.iconStart ? ev(declarations.icon.get("width")) : undefined)
    set("part.icon-end", "icon-size", state.iconEnd ? ev(declarations.icon.get("width")) : undefined)
  })
  return { ...code, classesFor: (v) => lists.get(v)!, variants: [...lists.keys()] }
}

export function badgeCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: Awaited<ReturnType<typeof loadBadgeCode>>, options: { memoize?: boolean } = {}) {
  return codeParityReport(
    input,
    code,
    { properties: PROPERTIES, labels: { noParts: "no-icons", noStates: "rest" }, classes: (a) => code.classesFor(a.props.get("prop.variant")!), expectedFlags: ["dark", "focusVisible", "hover", "iconEnd", "iconStart", "invalid"] },
    {
      scope: "Static code parity (Tailwind compilation of the pinned upstream badge.tsx). Not browser-rendered conformance and not accessibility conformance.",
      assumptions: ["Canonical configuration; 16 px root font size.", "Hover-capable device: rules inside @media (hover: hover) apply when hovered.", "Browser supports color-mix(): the @supports branches apply.", "Rendered as the default span; rendering another element is deferred."],
      deferred: [{ context: "render=a", note: "[a]:hover:* rules (hover backgrounds of default, secondary, destructive and outline) apply only when Badge renders an anchor; not compared." }],
      notes: ["The icon side padding uses physical has-data-[icon=inline-start]:pl-1.5 and inline-end:pr-1.5 classes; in right-to-left documents they apply to the opposite logical side."],
      expectedScope: { fixedContexts: [], assumedPresent: ["part.label"] },
    },
    options,
  )
}

export const badgeFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: { "text-underline-offset": "Figma text has no underline offset; underline is shown only on hover, which no variant depicts." },
  labels: { noParts: "no-icons", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { labelInset: true }),
  applicability(o, part, property) {
    if (part !== "part.root" && !o.assignment.variables.get(`part:${part}`)) return "skip"
    // Gap separates an icon from the label; without icons there is nothing to space.
    const slots = o.assignment.parts.get("part.icon-start") || o.assignment.parts.get("part.icon-end")
    return property === "gap" && !slots ? "not-applicable" : "compare"
  },
}

export const badgeFigmaReport = (input: ComponentInputs) => figmaParityReport(input, badgeFigmaAdapter)
