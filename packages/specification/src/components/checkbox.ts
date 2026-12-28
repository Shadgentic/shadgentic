// Checkbox parity adapters: the pinned upstream checkbox.tsx (Base UI Checkbox root and
// indicator, static class lists) and the read-only Figma Checkbox set. The indicator is rendered
// by the primitive while checked or indeterminate. Upstream's disabled: rules target :disabled,
// which the span root never matches (data-disabled is set instead): compared, and reported.

import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { choiceAttributes, slotClasses } from "./choice-control.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const CHECKBOX_SOURCE = "apps/website/src/components/ui/checkbox.tsx"
const PROPERTIES: [string, string][] = [
  ...["width", "height", "background-color", "border-color", "border-width", "radius", "ring-width", "ring-color", "opacity"].map((p) => ["part.root", p] as [string, string]),
  ["part.indicator", "foreground-color"],
  ["part.indicator", "icon-size"],
]

export type CheckboxCode = ComponentCode & { root: string[]; indicator: string[] }

export async function loadCheckboxCode(repo: string): Promise<CheckboxCode> {
  const [root, indicator] = [slotClasses(repo, CHECKBOX_SOURCE, "checkbox"), slotClasses(repo, CHECKBOX_SOURCE, "checkbox-indicator")]
  return { ...(await componentCode(repo, [root, indicator])), root, indicator }
}

const rendered = (a: CanonicalAssignment) => a.variables.get("state:state.checked") === true || a.variables.get("prop:prop.indeterminate") === true

export function checkboxTree(code: CheckboxCode, a: CanonicalAssignment): ElementSpec {
  const attrs = choiceAttributes(a, { indeterminate: true })
  // The indicator carries the root's state attributes; its check icon is the indicator part.
  const indicator: ElementSpec = { tag: "span", classes: code.indicator, attrs: { "data-slot": "checkbox-indicator", ...attrs }, children: [{ part: "part.indicator", tag: "svg", classes: [] }] }
  return { part: "part.root", tag: "span", classes: code.root, attrs: { "data-slot": "checkbox", role: "checkbox", ...attrs }, children: rendered(a) ? [indicator] : [] }
}

/** The indicator exists while checked or indeterminate; its color is the root's only while checked (indeterminate inherits the document's). */
const applies = (a: CanonicalAssignment, part: string, property?: string) =>
  part === "part.root" || (rendered(a) && (property !== "foreground-color" || a.variables.get("prop:prop.indeterminate") !== true))

export function checkboxCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: CheckboxCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "box", noStates: "unchecked" }, classes: () => [], tree: (a) => checkboxTree(code, a), applies, expectedFlags: ["dark", "focusVisible", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream checkbox.tsx) over every combination of checked, indeterminate, focus, disabled and invalid, with the attributes Base UI renders for each. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011): a span root with data-checked or data-unchecked, data-indeterminate replacing both, data-disabled, and aria-checked true, false or mixed; the indicator is mounted while checked or indeterminate."],
    deferred: [
      { context: "interaction and form integration", note: "Toggling, keyboard, the hidden native input and form submission are Base UI runtime behavior (Step 7)." },
      { context: "Field composition", note: "group/field and group/field-label selectors are not evaluated; Field is not onboarded." },
    ],
    notes: ["The hit area (::after inset) and transitions are layout. The unchecked indicator color is inherited."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.indicator"] },
  }, options)
}

export const checkboxFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "box", noStates: "unchecked" },
  observe: (o, part, property) => figmaValue(o, part, property, { width: () => true, contentIcon: part === "part.indicator" ? "part.indicator" : undefined }),
  applicability: (o, part, property) => (applies(o.assignment, part, property) ? "compare" : "skip"),
}

export const checkboxFigmaReport = (input: ComponentInputs) => figmaParityReport(input, checkboxFigmaAdapter)
