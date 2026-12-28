// Tabs parity adapters: the pinned upstream tabs.tsx (Base UI Tabs: Root, List with
// tabsListVariants, Tab, Panel) and the read-only Figma Tabs sets. Tabs render the attributes Base
// UI 1.9.0 renders: data-active and aria-selected on the selected tab, aria-disabled and
// data-disabled on a disabled tab (it stays focusable). The upstream Tabs writes data-orientation
// on its root but does not pass orientation to Base UI, so the list and tabs keep Base UI's
// horizontal orientation (DSC). The enumeration evaluates the first of two tabs; selection,
// keyboard navigation and panel switching are Base UI runtime (Step 7).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const TABS_SOURCE = "apps/website/src/components/ui/tabs.tsx"

const LIST = ["background-color", "radius", "padding-inline-start", "padding-inline-end", "padding-block", "height", "gap"]
const TRIGGER = ["radius", "border-width", "border-color", "padding-inline-start", "padding-inline-end", "padding-block", "gap", "font-size", "font-weight", "foreground-color", "background-color", "ring-width", "ring-color", "opacity"]
const PROPERTIES: [string, string][] = [
  ["part.root", "gap"],
  ...LIST.map((p) => ["part.list", p] as [string, string]),
  ...TRIGGER.map((p) => ["part.trigger", p] as [string, string]),
  ["part.icon-start", "icon-size"],
  ["part.icon-end", "icon-size"],
  ["part.content", "font-size"],
]

export type TabsCode = ComponentCode & { root: string[]; list: (variant: string) => string[]; trigger: string[]; content: string[] }

export async function loadTabsCode(repo: string): Promise<TabsCode> {
  const text = readFileSync(join(repo, TABS_SOURCE), "utf8")
  const list = cvaOf(repo, TABS_SOURCE, "tabsListVariants")
  const root = slotLiterals(text, TABS_SOURCE, "tabs")
  const trigger = slotLiterals(text, TABS_SOURCE, "tabs-trigger")
  const content = slotLiterals(text, TABS_SOURCE, "tabs-content")
  const lists = [root, ...Object.keys(list.variants.variant!).map((v) => list.build({ variant: v })), trigger, content]
  const code = await componentCode(repo, lists, undefined, { composition: true })
  return { ...code, root, list: (v) => list.build({ variant: v }), trigger, content }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

export interface TabsShape {
  orientation: string
  variant: string
  active: boolean
  disabled?: boolean
  focused?: boolean
  iconStart?: boolean
  iconEnd?: boolean
  content?: boolean
}

/** Tabs with two triggers (the first evaluated) and, optionally, the first trigger's panel. */
export function tabsTree(code: TabsCode, s: TabsShape): ElementSpec {
  // Base UI's own orientation: the upstream Tabs does not forward its prop (horizontal).
  const base = { "data-orientation": "horizontal", "data-activation-direction": "none" }
  const icon = (side: "start" | "end"): ElementSpec => ({ part: `part.icon-${side}`, tag: "svg", classes: [], attrs: { "data-icon": `inline-${side}` } })
  const tab = (evaluated: boolean, active: boolean): ElementSpec => ({
    ...(evaluated ? { part: "part.trigger" } : {}),
    tag: "button",
    classes: code.trigger,
    attrs: { type: "button", role: "tab", "data-slot": "tabs-trigger", ...base, "aria-selected": String(active), ...(active ? { "data-active": "" } : {}), ...(evaluated && s.disabled ? { "aria-disabled": "true", "data-disabled": "" } : { "aria-disabled": "false" }) },
    ...(evaluated && s.focused ? { focused: true } : {}),
    children: evaluated ? [...(s.iconStart ? [icon("start")] : []), ...(s.iconEnd ? [icon("end")] : [])] : [],
  })
  return {
    part: "part.root",
    tag: "div",
    classes: code.root,
    attrs: { "data-slot": "tabs", ...base, "data-orientation": s.orientation },
    children: [
      { part: "part.list", tag: "div", classes: code.list(s.variant), attrs: { role: "tablist", "data-slot": "tabs-list", "data-variant": s.variant, ...base }, children: [tab(true, s.active), tab(false, !s.active)] },
      ...(s.content ? [{ part: "part.content", tag: "div", classes: code.content, attrs: { role: "tabpanel", "data-slot": "tabs-content", ...base } }] : []),
    ],
  }
}

export function tabsAssignmentTree(code: TabsCode, a: CanonicalAssignment): ElementSpec {
  return tabsTree(code, {
    orientation: a.props.get("prop.orientation")!,
    variant: a.props.get("prop.variant")!,
    active: flag(a, "state:state.active"),
    disabled: flag(a, "prop:prop.disabled"),
    focused: flag(a, "state:state.focus-visible"),
    iconStart: flag(a, "part:part.icon-start"),
    iconEnd: flag(a, "part:part.icon-end"),
    content: flag(a, "part:part.content"),
  })
}

/**
 * Absent icons and panels have no values. A vertical list sizes to its content (h-fit, layout). The
 * active tab's shadow-sm is a box-shadow without a ring: the reader infers a ring color from any
 * box-shadow, so the ring color is compared only where a ring is declared (focus).
 */
const applies = (a: CanonicalAssignment, part: string, property?: string) =>
  part === "part.icon-start" || part === "part.icon-end" || part === "part.content"
    ? flag(a, `part:${part}`)
    : part === "part.list" && property === "height"
      ? a.props.get("prop.orientation") === "horizontal"
      : !(part === "part.trigger" && property === "ring-color" && !flag(a, "state:state.focus-visible"))

const px = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" && v.value.n === 0 ? 0 : v?.value ? JSON.stringify(v.value) : null)

/** Representative scenarios: the icon paddings in both directions (physical pl-1 and pr-1), the list per orientation, and the orientation Base UI receives. */
export function tabsScenarios(code: TabsCode) {
  const padding = (["ltr", "rtl"] as const).flatMap((dir) =>
    (["start", "end"] as const).map((side) => {
      const m = code.elements(tabsTree(code, { orientation: "horizontal", variant: "default", active: false, iconStart: side === "start", iconEnd: side === "end" }), { dark: false, dir } as CodeState)
      return { scenario: "icon padding", dir, icon: side, status: "recorded", paddingInlineStart: px(m.get("part.trigger|padding-inline-start")), paddingInlineEnd: px(m.get("part.trigger|padding-inline-end")) }
    }),
  )
  const lists = ["horizontal", "vertical"].flatMap((orientation) =>
    ["default", "line"].map((variant) => {
      const m = code.elements(tabsTree(code, { orientation, variant, active: true }), { dark: false, dir: "ltr" } as CodeState)
      return { scenario: "list", orientation, variant, status: "recorded", height: px(m.get("part.list|height")), rootGap: px(m.get("part.root|gap")) }
    }),
  )
  return { coverage: "representative", values: [...padding, ...lists, { scenario: "orientation forwarded to Base UI", status: "recorded", rootAttribute: "the orientation prop", listAndTabs: "horizontal (Base UI default; the prop is not passed)" }] }
}

export function tabsCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: TabsCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "trigger", noStates: "inactive" }, classes: () => [], tree: (a) => tabsAssignmentTree(code, a), applies, expectedFlags: ["dark", "disabled", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream tabs.tsx) of representative tabs with two triggers, the first evaluated, over every orientation, list variant, icon slot, presence of the panel and combination of active, hover, focus and disabled, as Base UI 1.9.0 renders it (composed tree). Icon paddings by direction and the list per orientation are representative scenarios. Not runtime behavior (selection, keyboard navigation, activation, panel switching) and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, DSC-006, OI-011): a disabled tab renders aria-disabled=true and data-disabled; the list and tabs carry Base UI's orientation (horizontal: the upstream Tabs does not forward its prop).", "Hover-capable device: rules inside @media (hover: hover) apply when hovered."],
    deferred: [
      { context: "selection and keyboard", note: "Selecting tabs, activateOnFocus, roving focus, loopFocus and the panels a selection mounts are Base UI runtime behavior (Step 7)." },
      { context: "line indicator", note: "The line variant's indicator is an ::after background with opacity, not a canonical property; recorded, not compared." },
    ],
    notes: ["The line variant's rounded-none is a unitless 0 (unverified against the dimension token).", "has-data-[icon=inline-end]:pr-1 and has-data-[icon=inline-start]:pl-1 are physical (OI-002): see the right-to-left scenarios.", "shadow-sm on the active default tab, outlines and transitions are rendering, not canonical properties."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: tabsScenarios(code),
  }, options)
}

export const tabsFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "trigger", noStates: "inactive" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true }),
  // Figma draws no trailing icon (assumed present by the core, so the trailing padding winner
  // would assume one): the end padding is not compared, as for Toggle.
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) && property !== "padding-inline-end" ? "compare" : "skip"),
}

/** The parts each bound Figma set draws. */
const SET_PARTS: Record<string, readonly string[]> = { Tabs: ["part.root"], TabsList: ["part.list"], TabsTrigger: ["part.trigger", "part.icon-start"], TabsContent: ["part.content"] }

export const tabsFigmaReport = (input: ComponentInputs) => figmaParityReport(input, tabsFigmaAdapter)
