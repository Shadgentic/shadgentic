// Radio Group parity adapters: the pinned upstream radio-group.tsx (Base UI RadioGroup and Radio
// root and indicator, static class lists) and the read-only Figma RadioGroupItem and RadioGroup
// sets. Selection is exclusive: each assignment evaluates one item inside a representative group
// of three, where the evaluated item is the selected one when checked and another item is
// otherwise. Item values are consumer data and are not evaluated.

import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { choiceAttributes, slotClasses } from "./choice-control.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const RADIO_GROUP_SOURCE = "apps/website/src/components/ui/radio-group.tsx"
const ITEM = ["width", "height", "background-color", "border-color", "border-width", "radius", "ring-width", "ring-color", "opacity"]
const PROPERTIES: [string, string][] = [
  ["part.root", "gap"],
  ...ITEM.map((p) => ["part.item", p] as [string, string]),
  ...["width", "height", "background-color", "radius"].map((p) => ["part.indicator", p] as [string, string]),
]

export type RadioGroupCode = ComponentCode & { group: string[]; item: string[]; indicator: string[]; dot: string[] }

export async function loadRadioGroupCode(repo: string): Promise<RadioGroupCode> {
  const [group, item, indicator] = ["radio-group", "radio-group-item", "radio-group-indicator"].map((s) => slotClasses(repo, RADIO_GROUP_SOURCE, s))
  // The indicator's dot is an unslotted span: the class list after the indicator's.
  const source = (await import("node:fs")).readFileSync(`${repo}/${RADIO_GROUP_SOURCE}`, "utf8")
  const dot = /<span className="([^"]+)"/.exec(source)![1]!.split(/\s+/)
  return { ...(await componentCode(repo, [group, item, indicator, dot])), group, item, indicator, dot }
}

const checked = (a: CanonicalAssignment) => a.variables.get("state:state.checked") === true

export function radioGroupTree(code: RadioGroupCode, a: CanonicalAssignment): ElementSpec {
  const item = (evaluated: boolean, isChecked: boolean): ElementSpec => {
    const attrs = evaluated ? choiceAttributes(a) : { [isChecked ? "data-checked" : "data-unchecked"]: "", "aria-checked": String(isChecked) }
    const indicator: ElementSpec = { tag: "span", classes: code.indicator, attrs: { "data-slot": "radio-group-indicator", ...attrs }, children: [{ ...(evaluated ? { part: "part.indicator" } : {}), tag: "span", classes: code.dot }] }
    return { ...(evaluated ? { part: "part.item" } : {}), tag: "span", classes: code.item, attrs: { "data-slot": "radio-group-item", role: "radio", ...attrs }, children: isChecked ? [indicator] : [] }
  }
  // Exclusive selection: exactly one checked item when the evaluated item is not the selected one.
  const items = checked(a) ? [item(true, true), item(false, false), item(false, false)] : [item(true, false), item(false, true), item(false, false)]
  return { part: "part.root", tag: "div", classes: code.group, attrs: { "data-slot": "radio-group", role: "radiogroup" }, children: items }
}

const applies = (a: CanonicalAssignment, part: string) => part !== "part.indicator" || checked(a)

export function radioGroupCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: RadioGroupCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "group", noStates: "unchecked" }, classes: () => [], tree: (a) => radioGroupTree(code, a), applies, expectedFlags: ["dark", "focusVisible", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream radio-group.tsx): one evaluated item in a representative group of three items with exclusive selection, over every combination of the item's checked, focus, disabled and invalid states. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011): span items with data-checked or data-unchecked, data-disabled and aria-checked; the indicator is mounted while checked.", "Representative group: three items, at most one checked; when the evaluated item is unchecked, another item is checked."],
    deferred: [
      { context: "selection, keyboard and focus management", note: "Arrow-key selection, roving focus, skipping disabled items and form integration are Base UI runtime behavior (Step 7)." },
      { context: "Field composition", note: "group/field-label selectors are not evaluated; Field is not onboarded." },
    ],
    notes: ["The indicator dot's centering (absolute, translate) and the hit area are layout. Item labels are consumer composition."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.indicator"] },
  }, options)
}

const SET_PARTS: Record<string, readonly string[]> = { RadioGroupItem: ["part.item", "part.indicator"], RadioGroup: ["part.root"] }

export const radioGroupFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "group", noStates: "unchecked" },
  observe: (o, part, property) => figmaValue(o, part, property, { width: () => true, height: () => true }),
  // An ellipse is round by construction: the dot's radius is not a Figma property.
  applicability: (o, part, property) => (!SET_PARTS[o.set]?.includes(part) || !applies(o.assignment, part) ? "skip" : part === "part.indicator" && property === "radius" ? "not-applicable" : "compare"),
}

export const radioGroupFigmaReport = (input: ComponentInputs) => figmaParityReport(input, radioGroupFigmaAdapter)
