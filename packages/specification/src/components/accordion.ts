// Accordion parity adapters: the pinned upstream accordion.tsx (Base UI Accordion: Root, Item,
// Header, Trigger with two chevrons, Panel with an inner body) and the read-only Figma Accordion
// sets. Items are disclosures with the attributes Base UI 1.9.0 renders (data-open or data-closed,
// data-disabled, aria-expanded and data-panel-open on the trigger, the native disabled attribute
// on a disabled trigger). The enumeration evaluates the first of two items (it has a following
// sibling); the last item and the closed panel kept mounted are representative scenarios.
// Expansion, keyboard navigation and the panel's measured height are Base UI runtime (Step 7).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"
import { ANIMATION_UNSUPPORTED } from "./skeleton.ts"

export const ACCORDION_SOURCE = "apps/website/src/components/ui/accordion.tsx"

const TRIGGER = ["radius", "border-width", "border-color", "padding-block", "font-size", "line-height", "font-weight", "text-decoration", "ring-width", "ring-color", "opacity"]
const PROPERTIES: [string, string][] = [
  ["part.item", "border-block-end-width"],
  ["part.item", "border-color"],
  ...TRIGGER.map((p) => ["part.trigger", p] as [string, string]),
  ["part.indicator", "icon-size"],
  ["part.indicator", "foreground-color"],
  ["part.content", "font-size"],
  ["part.content", "animation-name"],
  ["part.body", "padding-block-end"],
  ["part.body", "padding-block-start"],
]

export type AccordionCode = ComponentCode & { root: string[]; item: string[]; header: string[]; trigger: string[]; iconDown: string[]; iconUp: string[]; content: string[]; body: string[] }

export async function loadAccordionCode(repo: string): Promise<AccordionCode> {
  const text = readFileSync(join(repo, ACCORDION_SOURCE), "utf8")
  const literal = (re: RegExp, what: string) => {
    const m = re.exec(text)?.[1]
    if (!m) throw new Error(`${ACCORDION_SOURCE}: no ${what} class list.`)
    return m.split(/\s+/).filter(Boolean)
  }
  const root = slotLiterals(text, ACCORDION_SOURCE, "accordion")
  const item = slotLiterals(text, ACCORDION_SOURCE, "accordion-item")
  const header = literal(/<AccordionPrimitive\.Header className="([^"]+)"/, "header")
  const trigger = slotLiterals(text, ACCORDION_SOURCE, "accordion-trigger")
  const iconDown = literal(/<ChevronDownIcon data-slot="accordion-trigger-icon" className="([^"]+)"/, "closed chevron")
  const iconUp = literal(/<ChevronUpIcon data-slot="accordion-trigger-icon" className="([^"]+)"/, "open chevron")
  const content = literal(/data-slot="accordion-content"\s*className="([^"]+)"/, "panel")
  const body = literal(/<div\s*className=\{cn\(\s*"([^"]+)"/, "body")
  const code = await componentCode(repo, [root, item, header, trigger, iconDown, iconUp, content, body], undefined, { composition: true })
  return { ...code, root, item, header, trigger, iconDown, iconUp, content, body }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

export interface ItemShape {
  open: boolean
  disabled?: boolean
  focused?: boolean
  /** The panel is mounted (open, or closed with keepMounted). */
  content: boolean
  /** Canonical parts of this item's elements, when it is the evaluated item. */
  evaluated?: boolean
}

/** One AccordionItem as Base UI 1.9.0 renders it. */
export function itemTree(code: AccordionCode, s: ItemShape): ElementSpec {
  const part = (p: string) => (s.evaluated ? { part: p } : {})
  const state = { ...(s.open ? { "data-open": "" } : { "data-closed": "" }), ...(s.disabled ? { "data-disabled": "" } : {}), "data-orientation": "vertical" }
  const icon = (classes: string[], shown: boolean): ElementSpec => ({ ...(shown ? part("part.indicator") : {}), tag: "svg", classes, attrs: { "data-slot": "accordion-trigger-icon", "aria-hidden": "true" } })
  const trigger: ElementSpec = {
    ...part("part.trigger"),
    tag: "button",
    classes: code.trigger,
    attrs: { type: "button", "data-slot": "accordion-trigger", "aria-expanded": String(s.open), ...state, ...(s.open ? { "data-panel-open": "" } : {}), ...(s.disabled ? { disabled: "" } : {}) },
    ...(s.focused ? { focused: true } : {}),
    // Both chevrons render; the open state selects the displayed one.
    children: [icon(code.iconDown, !s.open), icon(code.iconUp, s.open)],
  }
  const panel: ElementSpec[] = s.content
    ? [{ ...part("part.content"), tag: "div", classes: code.content, attrs: { "data-slot": "accordion-content", ...state, ...(s.open ? {} : { hidden: "" }) }, children: [{ ...part("part.body"), tag: "div", classes: code.body }] }]
    : []
  return { ...part("part.item"), tag: "div", classes: code.item, attrs: { "data-slot": "accordion-item", ...state }, children: [{ tag: "h3", classes: code.header, attrs: state, children: [trigger] }, ...panel] }
}

/** A representative accordion of two items; the first (not the last) is evaluated. */
export function accordionTree(code: AccordionCode, a: CanonicalAssignment): ElementSpec {
  const first = itemTree(code, { open: flag(a, "state:state.open"), disabled: flag(a, "prop:prop.disabled"), focused: flag(a, "state:state.focus-visible"), content: flag(a, "part:part.content"), evaluated: true })
  return { part: "part.root", tag: "div", classes: code.root, attrs: { "data-slot": "accordion", "data-orientation": "vertical" }, children: [first, itemTree(code, { open: false, content: false })] }
}

/** The panel and its body exist only when mounted. */
const applies = (a: CanonicalAssignment, part: string) => (part === "part.content" || part === "part.body" ? flag(a, "part:part.content") : true)

const px = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" && v.value.n === 0 ? 0 : v?.value ? JSON.stringify(v.value) : null)

/** Representative scenarios: the item border by position (the last item has none), and the disabled trigger's attributes under Base UI 1.9.0. */
export function accordionScenarios(code: AccordionCode) {
  const LTR = { dark: false, dir: "ltr" } as CodeState
  const borders = [1, 2, 3].flatMap((count) =>
    Array.from({ length: count }, (_, i) => {
      const items = Array.from({ length: count }, (_, j) => itemTree(code, { open: false, content: false, evaluated: j === i }))
      const m = code.elements({ tag: "div", classes: code.root, attrs: { "data-slot": "accordion" }, children: items }, LTR)
      return { scenario: "item border by position", items: count, index: i, status: "recorded", borderBlockEnd: px(m.get("part.item|border-block-end-width")) }
    }),
  )
  const disabled = (["native disabled (Base UI 1.9.0)", "aria-disabled (Base UI 1.6.0, focusableWhenDisabled)"] as const).map((rendering) => {
    const tree = itemTree(code, { open: false, content: false, evaluated: true })
    const button = tree.children![0]!.children![0]!
    const attrs = rendering.startsWith("native") ? { ...button.attrs, disabled: "", "data-disabled": "" } : { ...button.attrs, "aria-disabled": "true", "data-disabled": "" }
    const m = code.elements({ tag: "div", classes: code.root, children: [{ ...tree, children: [{ ...tree.children![0]!, children: [{ ...button, attrs }] }] }] }, LTR)
    const opacity = m.get("part.trigger|opacity")?.value as { kind: string; p?: number } | undefined
    return { scenario: "disabled trigger", rendering, status: "recorded", opacityPercent: opacity?.kind === "percent" ? opacity.p : null }
  })
  return { coverage: "representative", values: [...borders, ...disabled] }
}

export function accordionCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: AccordionCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "trigger", noStates: "closed" }, classes: () => [], tree: (a) => accordionTree(code, a), applies, expectedFlags: ["dark", "disabled", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream accordion.tsx) of a representative accordion of two items, the first evaluated, over every orientation, presence of the panel and combination of open, disabled, hover and focus, as Base UI 1.9.0 renders it (composed tree). Item borders by position and the disabled trigger under both Base UI renderings are representative scenarios. Not runtime behavior (expansion, keyboard navigation, panel measurement, animation) and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, DSC-006, OI-011): a disabled trigger renders the native disabled attribute, not aria-disabled.", "Hover-capable device: rules inside @media (hover: hover) apply when hovered."],
    deferred: [
      { context: "disclosure behavior", note: "Opening and closing, single or multiple expansion, keyboard navigation, focus and the heading level are Base UI runtime behavior (Step 7)." },
      { context: "panel height", note: "--accordion-panel-height is measured at runtime; the open and close animations are evaluated as declared keyframes names only (Step 7)." },
    ],
    notes: ["The trigger's text color is inherited. The orientation changes keyboard navigation only: no class depends on it.", "not-last:border-b is compared as the item's block-end border; it is listed among the unrepresented classes because the reader keeps its unrepresented list unchanged for existing components (border-bottom-width).", "The chevrons hide through group-aria-expanded/accordion-trigger; the displayed one is the indicator."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.body"] },
    representative: accordionScenarios(code),
  }, options)
}

export const accordionFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {
    "animation-name": ANIMATION_UNSUPPORTED,
    "border-block-end-width": "Figma draws the item divider as a filled layer (border-b), not a stroke; its presence is the Show Border property (position, composition).",
  },
  labels: { noParts: "trigger", noStates: "closed" },
  observe: (o, part, property) => figmaValue(o, part, property),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

/** The parts each bound Figma set draws. */
const SET_PARTS: Record<string, readonly string[]> = { AccordionTrigger: ["part.trigger", "part.indicator"], AccordionItem: ["part.item"], AccordionContent: ["part.content", "part.body"] }

export const accordionFigmaReport = (input: ComponentInputs) => figmaParityReport(input, accordionFigmaAdapter)
