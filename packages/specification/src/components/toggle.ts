// Toggle parity adapters: the pinned upstream toggle.tsx (toggleVariants on the Base UI Toggle, a
// native button) and the read-only Figma Toggle set. The on state is aria-pressed=true, rendered
// by Base UI from pressed or defaultPressed: a tree attribute, distinct from the transient
// :active of a button (Toggle has no :active styling). Icon slots are cascade flags (data-icon),
// as in Badge and Button; icons are svg children for their size.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { extractCvaConfigs } from "@shadgentic/upstream"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const TOGGLE_SOURCE = "apps/website/src/components/ui/toggle.tsx"
export const TOGGLE_ROOT = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight", "ring-width", "ring-color", "opacity"]
const PROPERTIES: [string, string][] = [...TOGGLE_ROOT.map((p) => ["part.root", p] as [string, string]), ["part.icon-start", "icon-size"], ["part.icon-end", "icon-size"]]

export type ToggleCode = ComponentCode & { classesFor: (variant: string, size: string) => string[]; build: (o: { variant: string; size: string }) => string }

/** toggleVariants, read statically and built with the installed cva and cn (also for ToggleGroupItem). */
export async function toggleVariantsOf(repo: string) {
  const config = extractCvaConfigs(TOGGLE_SOURCE, readFileSync(join(repo, TOGGLE_SOURCE), "utf8"))?.find((c) => c.name === "toggleVariants")
  if (!config) throw new Error("toggleVariants cannot be read statically from the pinned source")
  const { cva, cn } = codeTools(repo)
  return { build: cva(config.base, { variants: config.variants, defaultVariants: config.defaultVariants }) as (o: { variant: string; size: string }) => string, cn, variants: Object.keys(config.variants.variant!), sizes: Object.keys(config.variants.size!) }
}

export async function loadToggleCode(repo: string): Promise<ToggleCode> {
  const { build, cn, variants, sizes } = await toggleVariantsOf(repo)
  // Toggle renders className={cn(toggleVariants({ variant, size, className }))}.
  const lists = new Map(variants.flatMap((v) => sizes.map((s) => [`${v}|${s}`, cn(build({ variant: v, size: s })).split(/\s+/).filter(Boolean)] as const)))
  return { ...(await componentCode(repo, [...lists.values()])), classesFor: (v, s) => lists.get(`${v}|${s}`)!, build }
}

/** The toggle element of an assignment: Base UI's aria-pressed and the icon children. */
export function toggleElement(classes: readonly string[], a: CanonicalAssignment, extra: { part?: string; slot?: string; attrs?: Record<string, string> } = {}): ElementSpec {
  const on = a.variables.get("state:state.on") === true
  // A standalone toggle's icons are its icon parts; a group item's icons are not compared.
  const icon = (side: "start" | "end"): ElementSpec[] => (a.variables.get(`part:part.icon-${side}`) === true ? [{ ...(extra.part === undefined ? { part: `part.icon-${side}` } : {}), tag: "svg", classes: [], attrs: { "data-icon": `inline-${side}` } }] : [])
  return { ...(extra.part !== undefined ? { part: extra.part } : { part: "part.root" }), tag: "button", classes, attrs: { "data-slot": extra.slot ?? "toggle", "aria-pressed": String(on), ...(on ? { "data-pressed": "" } : {}), ...extra.attrs }, children: [...icon("start"), ...icon("end")] }
}

/** Present icon parts only; border color and width exist only for the outline variant (the default has no border width). */
const applies = (a: CanonicalAssignment, part: string, property?: string) =>
  part === "part.root" ? !(property?.startsWith("border-") && a.props.get("prop.variant") !== "outline") : a.variables.get(`part:${part}`) !== false

export function toggleCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ToggleCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "text", noStates: "off" }, classes: () => [], tree: (a) => toggleElement(code.classesFor(a.props.get("prop.variant")!, a.props.get("prop.size")!), a), partsAsFlags: true, applies, expectedFlags: ["dark", "disabled", "focusVisible", "hover", "iconEnd", "iconStart", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream toggle.tsx) over every variant, size, icon slot and combination of on, hover, focus, disabled and invalid. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011): a native button with aria-pressed and data-pressed."],
    deferred: [{ context: "toggling and keyboard", note: "Pressing, keyboard toggling and controlled or uncontrolled state changes are runtime behavior (Step 7)." }],
    notes: ["data-[state=on]:bg-muted targets a Radix attribute Base UI does not render; the on fill comes from aria-pressed:bg-muted.", "min-width, whitespace and transitions are layout. The off color is inherited."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

export const toggleFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "text", noStates: "off" },
  observe: (o, part, property) => figmaValue(o, part, property, { labelInset: true, framePadding: true }),
  // Figma draws no trailing icon (assumed present by the core, so the trailing padding winner
  // would assume one), and the label color the contract leaves inherited outside hover.
  applicability: (o, part, property) =>
    !applies(o.assignment, part, property) || part === "part.icon-end" || property === "padding-inline-end" || (property === "foreground-color" && !o.assignment.states.has("state.hover")) ? "skip" : "compare",
}

export const toggleFigmaReport = (input: ComponentInputs) => figmaParityReport(input, toggleFigmaAdapter)
