// Toggle Group parity adapters: the pinned upstream toggle-group.tsx (Base UI ToggleGroup; items are
// Base UI Toggles with toggleVariants and group classes) and the read-only Figma ToggleGroup set.
// Items meet the Toggle contract: the group evaluates its own requirements (gap, radius) over a
// representative group of three items at the default spacing (2), and checks as representative
// scenarios that items equal a standalone Toggle at that spacing and how they join at spacing 0.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"
import { loadToggleCode, toggleElement, toggleVariantsOf, TOGGLE_ROOT, type ToggleCode } from "./toggle.ts"

export const TOGGLE_GROUP_SOURCE = "apps/website/src/components/ui/toggle-group.tsx"
const PROPERTIES: [string, string][] = [["part.root", "gap"], ["part.root", "radius"]]

export type ToggleGroupCode = ComponentCode & { group: string[]; item: (variant: string, size: string) => string[]; toggle: ToggleCode }

export async function loadToggleGroupCode(repo: string): Promise<ToggleGroupCode> {
  const source = readFileSync(join(repo, TOGGLE_GROUP_SOURCE), "utf8")
  const lits = [...source.matchAll(/cn\(\s*"([^"]+)"/g)].map((m) => m[1]!)
  if (lits.length !== 2) throw new Error(`${TOGGLE_GROUP_SOURCE}: expected two cn("…") class lists, found ${lits.length}.`)
  const [group, itemStatic] = lits as [string, string]
  const { build, cn, variants, sizes } = await toggleVariantsOf(repo)
  // ToggleGroupItem renders className={cn("…", toggleVariants({ variant, size }), className)}.
  const items = new Map(variants.flatMap((v) => sizes.map((s) => [`${v}|${s}`, cn(itemStatic, build({ variant: v, size: s })).split(/\s+/).filter(Boolean)] as const)))
  const groupClasses = group.split(/\s+/)
  const [code, toggle] = await Promise.all([componentCode(repo, [groupClasses, ...items.values()]), loadToggleCode(repo)])
  return { ...code, group: groupClasses, item: (v, s) => items.get(`${v}|${s}`)!, toggle }
}

/** A group of three items (the evaluated item is the first) at a spacing, as ToggleGroup renders it. */
export function toggleGroupTree(code: ToggleGroupCode, a: CanonicalAssignment, spacing = 2): ElementSpec {
  const [variant, size, orientation] = ["prop.variant", "prop.size", "prop.orientation"].map((p) => a.props.get(p)!) as [string, string, string]
  const data = { "data-variant": variant, "data-size": size, "data-spacing": String(spacing) }
  const item = (i: number) => toggleElement(code.item(variant, size), a, { part: i === 0 ? "part.item" : "", slot: "toggle-group-item", attrs: data })
  return { part: "part.root", tag: "div", classes: code.group, attrs: { "data-slot": "toggle-group", ...data, "data-orientation": orientation }, style: { "--gap": String(spacing) }, children: [0, 1, 2].map(item) }
}

const ORIENTATION = "prop:prop.orientation"
const STATE = { dark: false, dir: "ltr", horizontal: true, vertical: false } as CodeState
// Lengths in px; a unitless 0 (rounded-none) is 0; anything else is reported as evaluated.
const px = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" && v.value.n === 0 ? 0 : v?.value ? JSON.stringify(v.value) : null)

/** Representative scenarios: items equal a standalone Toggle at spacing 2; joined items at spacing 0; the gap at spacing 1. */
export function toggleGroupScenarios(code: ToggleGroupCode) {
  const a = (variant: string, size: string) => ({ props: new Map([["prop.variant", variant], ["prop.size", size], ["prop.orientation", "horizontal"]]), variables: new Map() }) as unknown as CanonicalAssignment
  const equal = ["default", "outline"].flatMap((variant) =>
    ["default", "sm", "lg"].map((size) => {
      const item = code.elements(toggleGroupTree(code, a(variant, size)), STATE)
      const alone = code.toggle.elements(toggleElement(code.toggle.classesFor(variant, size), a(variant, size)), STATE)
      const differing = TOGGLE_ROOT.filter((p) => JSON.stringify(item.get(`part.item|${p}`)?.value) !== JSON.stringify(alone.get(`part.root|${p}`)?.value))
      return { variant, size, status: differing.length ? "mismatch" : "match", ...(differing.length ? { differing } : {}) }
    }),
  )
  const joined = ["default", "outline"].flatMap((variant) => {
    const tree = toggleGroupTree(code, a(variant, "default"), 0)
    return [0, 1, 2].map((i) => {
      const t = { ...tree, children: tree.children!.map((c, j) => ({ ...c, part: j === i ? "part.item" : undefined })) }
      const m = code.elements(t, STATE)
      const corners = ["top-left", "top-right", "bottom-right", "bottom-left"].map((c) => px(m.get(`part.item|radius-${c}`)))
      const sides = ["top", "right", "bottom", "left"].map((x) => px(m.get(`part.item|border-${x}-width`)))
      return { variant, position: ["first", "middle", "last"][i], cornerRadii: corners, borderWidths: sides, paddingInlineStart: px(m.get("part.item|padding-inline-start")) }
    })
  })
  const gaps = [0, 1, 2].map((spacing) => ({ spacing, gap: px(code.elements(toggleGroupTree(code, a("default", "default"), spacing), STATE).get("part.root|gap")) }))
  return { coverage: "representative", values: [...equal.map((e) => ({ scenario: "item equals Toggle", ...e })), ...joined.map((j) => ({ scenario: "joined at spacing 0", status: "recorded", ...j })), ...gaps.map((g) => ({ scenario: "gap by spacing", status: "recorded", ...g }))] }
}

export function toggleGroupCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ToggleGroupCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "group", noStates: "rest" }, classes: () => [], tree: (a) => toggleGroupTree(code, a), extraFlags: [[ORIENTATION, "horizontal", "horizontal"], [ORIENTATION, "vertical", "vertical"]], expectedFlags: ["dark", "horizontal", "vertical"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream toggle-group.tsx): a representative group of three items at the default spacing (2) over every variant, size and orientation. Item requirements are the Toggle contract's, checked as representative scenarios; spacing is numeric and not enumerated. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011): ToggleGroup is a div; items are Toggle buttons with aria-pressed.", "Spacing 2 (the default) for enumeration; spacing 0 and 1 are representative."],
    deferred: [{ context: "selection, keyboard and focus", note: "Single and multiple selection, roving focus and arrow-key navigation are Base UI runtime behavior (Step 7)." }],
    notes: ["The gap is --spacing(var(--gap)) from the inline --gap custom property; per-corner radii of joined items are recorded as scenarios (the canonical radius is one value)."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: toggleGroupScenarios(code),
  }, options)
}

export const toggleGroupFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "group", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property),
  // The Figma group draws its gap on the inner slot and its spacing as a preset: only spacing 2 is the canonical default.
  applicability: (o, part, property) => (property === "gap" && Number(o.assignment.props.get("prop.spacing")) !== 2 ? "skip" : "compare"),
}

export const toggleGroupFigmaReport = (input: ComponentInputs) => figmaParityReport(input, toggleGroupFigmaAdapter)
