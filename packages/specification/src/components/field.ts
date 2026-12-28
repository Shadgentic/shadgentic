// Field parity adapters: the pinned upstream field.tsx module (Field with fieldVariants, FieldLabel
// on the Label component, FieldTitle, FieldContent, FieldDescription, FieldError, FieldSet,
// FieldLegend, FieldGroup, FieldSeparator on the Separator component) and the read-only Figma Field
// sets. Invalid and disabled are the consumer's data-invalid and data-disabled on Field. Evaluated
// as a composed tree (composition cascade). Controls keep their own contracts; how Checkbox,
// Switch and RadioGroupItem respond to their Field context (DSC-052) is recorded as representative
// composition scenarios over their own pinned sources.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { CHECKBOX_SOURCE } from "./checkbox.ts"
import { slotClasses } from "./choice-control.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, staticClasses, type ComponentInputs } from "./shared.ts"

export const FIELD_SOURCE = "apps/website/src/components/ui/field.tsx"
export const LABEL_SOURCE = "apps/website/src/components/ui/label.tsx"
export const SEPARATOR_SOURCE = "apps/website/src/components/ui/separator.tsx"
const SWITCH_SOURCE = "apps/website/src/components/ui/switch.tsx"
const RADIO_SOURCE = "apps/website/src/components/ui/radio-group.tsx"
/** Upstream sources the Field evidence reads besides field.tsx (its cache key). */
export const FIELD_SOURCES = [LABEL_SOURCE, SEPARATOR_SOURCE, CHECKBOX_SOURCE, SWITCH_SOURCE, RADIO_SOURCE]

const TEXT = ["font-size", "font-weight", "foreground-color"]
const PROPERTIES: [string, string][] = [
  ["part.root", "gap"],
  ...["gap", ...TEXT, "opacity"].map((p) => ["part.label", p] as [string, string]),
  ...[...TEXT, "opacity"].map((p) => ["part.title", p] as [string, string]),
  ["part.content", "gap"],
  ...TEXT.map((p) => ["part.description", p] as [string, string]),
  ...TEXT.map((p) => ["part.error", p] as [string, string]),
  ["part.set", "gap"],
  ["part.legend", "font-size"],
  ["part.legend", "font-weight"],
  ["part.group", "gap"],
  ["part.separator", "height"],
]

export interface FieldClasses {
  field: (orientation: string) => string[]
  label: string[]
  title: string[]
  content: string[]
  description: string[]
  error: string[]
  set: string[]
  legend: string[]
  group: string[]
  separator: string[]
  separatorLine: string[]
}

export type FieldCode = ComponentCode & { classes: FieldClasses; scenarios: ComponentCode & { controls: Record<"checkbox" | "switch" | "radio", string[]> } }

export function fieldClasses(repo: string): FieldClasses {
  const text = readFileSync(join(repo, FIELD_SOURCE), "utf8")
  const lits = (slot: string, nth = 0) => slotLiterals(text, FIELD_SOURCE, slot, nth)
  const { build, cn } = cvaOf(repo, FIELD_SOURCE, "fieldVariants")
  const labelBase = staticClasses(readFileSync(join(repo, LABEL_SOURCE), "utf8"), LABEL_SOURCE)
  const separatorBase = staticClasses(readFileSync(join(repo, SEPARATOR_SOURCE), "utf8"), SEPARATOR_SOURCE)
  const lineClass = /<Separator className="([^"]+)"/.exec(text)?.[1]
  if (!lineClass) throw new Error(`${FIELD_SOURCE}: no FieldSeparator line class list.`)
  return {
    // Field renders cn(fieldVariants({ orientation }), className); FieldLabel renders the Label with its classes.
    field: (orientation) => build({ orientation }),
    label: cn(labelBase.join(" "), lits("field-label").join(" ")),
    title: lits("field-label", 1),
    content: lits("field-content"),
    description: lits("field-description"),
    error: lits("field-error"),
    set: lits("field-set"),
    legend: lits("field-legend"),
    group: lits("field-group"),
    separator: lits("field-separator"),
    separatorLine: cn(separatorBase.join(" "), lineClass),
  }
}

export async function loadFieldCode(repo: string): Promise<FieldCode> {
  const classes = fieldClasses(repo)
  const lists = [...["vertical", "horizontal", "responsive"].map(classes.field), classes.label, classes.title, classes.content, classes.description, classes.error, classes.set, classes.legend, classes.group, classes.separator, classes.separatorLine]
  const controls = { checkbox: slotClasses(repo, CHECKBOX_SOURCE, "checkbox"), switch: slotClasses(repo, SWITCH_SOURCE, "switch"), radio: slotClasses(repo, RADIO_SOURCE, "radio-group-item") }
  const [code, scenarios] = await Promise.all([
    componentCode(repo, lists, undefined, { composition: true }),
    componentCode(repo, [...lists, ...Object.values(controls)], undefined, { composition: true }),
  ])
  return { ...code, classes, scenarios: { ...scenarios, controls } }
}

const flag = (a: CanonicalAssignment, state: string) => a.variables.get(`state:${state}`) === true
/** Optional parts are rendered only when present; wrappers of an absent set or group stay, without the part. */
const present = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) !== false
const applies = (a: CanonicalAssignment, part: string) => present(a, part)
const only = (a: CanonicalAssignment, part: string, e: ElementSpec): ElementSpec[] => (present(a, part) ? [e] : [])

/** A representative fieldset: a legend and a group holding one field (label, control, content, error) and a separator. */
export function fieldTree(c: FieldClasses, a: CanonicalAssignment): ElementSpec {
  const orientation = a.props.get("prop.orientation")!
  const texts: ElementSpec[] = [
    ...only(a, "part.title", { part: "part.title", tag: "div", classes: c.title, attrs: { "data-slot": "field-label" } }),
    ...only(a, "part.description", { part: "part.description", tag: "p", classes: c.description, attrs: { "data-slot": "field-description" } }),
  ]
  const field: ElementSpec = {
    part: "part.root",
    tag: "div",
    classes: c.field(orientation),
    attrs: { role: "group", "data-slot": "field", "data-orientation": orientation, ...(flag(a, "state.invalid") ? { "data-invalid": "true" } : {}), ...(flag(a, "state.disabled") ? { "data-disabled": "true" } : {}) },
    children: [
      ...only(a, "part.label", { part: "part.label", tag: "label", classes: c.label, attrs: { "data-slot": "field-label" } }),
      // The consumer's control: its own contract, not evaluated here.
      { tag: "input", classes: [], attrs: { "data-slot": "input" } },
      // Title and description sit in FieldContent when it is present, otherwise directly in Field.
      ...(present(a, "part.content") ? [{ part: "part.content", tag: "div", classes: c.content, attrs: { "data-slot": "field-content" }, children: texts }] : texts),
      ...only(a, "part.error", { part: "part.error", tag: "div", classes: c.error, attrs: { role: "alert", "data-slot": "field-error" } }),
    ],
  }
  const group: ElementSpec = { tag: "div", classes: c.group, attrs: { "data-slot": "field-group" }, children: [
    field,
    ...only(a, "part.separator", { part: "part.separator", tag: "div", classes: c.separator, attrs: { "data-slot": "field-separator", "data-content": "false" }, children: [{ tag: "div", classes: c.separatorLine, attrs: { "data-slot": "separator", "data-orientation": "horizontal" } }] }),
  ] }
  const set: ElementSpec = { tag: "fieldset", classes: c.set, attrs: { "data-slot": "field-set" }, children: [
    ...only(a, "part.legend", { part: "part.legend", tag: "legend", classes: c.legend, attrs: { "data-slot": "field-legend", "data-variant": a.props.get("prop.legend-variant")! } }),
    present(a, "part.group") ? { ...group, part: "part.group" } : group,
  ] }
  return present(a, "part.set") ? { ...set, part: "part.set" } : set
}

const STATE = { dark: false, dir: "ltr" } as CodeState
const num = (v: { value?: { kind: string; px?: number; n?: number } } | undefined) => (v?.value?.kind === "length" ? v.value.px : v?.value?.kind === "number" ? v.value.n : v?.value ? JSON.stringify(v.value) : null)
const color = (v: { value?: unknown } | undefined) => (v?.value ? JSON.stringify(v.value) : null)

/**
 * Representative composition scenarios (DSC-052): a control inside a selectable card (a FieldLabel
 * wrapping a horizontal Field) and inside a disabled Field, over the controls' own pinned classes,
 * against the same control alone. Base UI renders a hidden native input beside each span control;
 * it carries the disabled attribute that group-has-disabled/field reads.
 */
export function fieldScenarios(code: FieldCode) {
  const { classes: c, scenarios: s } = code
  const control = (kind: "checkbox" | "switch" | "radio", o: { checked?: boolean; focused?: boolean; disabled?: boolean }): ElementSpec[] => [
    { part: "part.control", tag: "span", classes: s.controls[kind], attrs: { "data-slot": kind === "radio" ? "radio-group-item" : kind, ...(o.checked ? { "data-checked": "", "aria-checked": "true" } : { "data-unchecked": "", "aria-checked": "false" }), ...(o.disabled ? { "data-disabled": "" } : {}) }, ...(o.focused ? { focused: true } : {}) },
    { tag: "input", classes: [], attrs: { type: kind === "radio" ? "radio" : "checkbox", "aria-hidden": "true", ...(o.disabled ? { disabled: "" } : {}) } },
  ]
  const card = (kind: "checkbox" | "switch" | "radio", o: { checked?: boolean; focused?: boolean }): ElementSpec => ({
    part: "part.label", tag: "label", classes: c.label, attrs: { "data-slot": "field-label" },
    children: [{ tag: "div", classes: c.field("horizontal"), attrs: { role: "group", "data-slot": "field", "data-orientation": "horizontal" }, children: [...control(kind, o), { tag: "div", classes: c.content, attrs: { "data-slot": "field-content" }, children: [{ tag: "div", classes: c.title, attrs: { "data-slot": "field-label" } }] }] }],
  })
  const alone = (kind: "checkbox" | "switch" | "radio", o: { checked?: boolean; focused?: boolean; disabled?: boolean }): ElementSpec => ({ tag: "div", classes: [], children: control(kind, o) })
  const read = (tree: ElementSpec, o: { focused?: boolean }) => s.elements(tree, { ...STATE, focusVisible: !!o.focused } as CodeState)
  const values: Record<string, unknown>[] = []
  for (const kind of ["checkbox", "switch", "radio"] as const)
    for (const checked of [false, true])
      for (const focused of [false, true]) {
        const inCard = read(card(kind, { checked, focused }), { focused })
        const standalone = read(alone(kind, { checked, focused }), { focused })
        values.push({
          scenario: "control in a choice card", kind, checked, focused, status: "recorded",
          card: { borderWidth: num(inCard.get("part.label|border-width")), radius: num(inCard.get("part.label|radius")), ringWidth: num(inCard.get("part.label|ring-width")), background: color(inCard.get("part.label|background-color")), borderColor: color(inCard.get("part.label|border-color")) },
          control: { ringWidth: num(inCard.get("part.control|ring-width")), borderColor: color(inCard.get("part.control|border-color")) },
          standalone: { ringWidth: num(standalone.get("part.control|ring-width")), borderColor: color(standalone.get("part.control|border-color")) },
        })
      }
  for (const kind of ["checkbox", "switch", "radio"] as const) {
    const disabledField: ElementSpec = { tag: "div", classes: c.field("horizontal"), attrs: { role: "group", "data-slot": "field", "data-orientation": "horizontal", "data-disabled": "true" }, children: [...control(kind, { disabled: true }), { part: "part.label", tag: "label", classes: c.label, attrs: { "data-slot": "field-label" } }] }
    const inField = read(disabledField, {})
    const standalone = read(alone(kind, { disabled: true }), {})
    values.push({ scenario: "disabled control in a disabled field", kind, status: "recorded", controlOpacity: num(inField.get("part.control|opacity")), standaloneOpacity: num(standalone.get("part.control|opacity")), labelOpacity: num(inField.get("part.label|opacity")) })
  }
  return { coverage: "representative", values }
}

export function fieldCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: FieldCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "field", noStates: "rest" }, classes: () => [], tree: (a) => fieldTree(code.classes, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream field.tsx with label.tsx and separator.tsx) over a representative fieldset (legend, group, one field with label, control, content, description and error, separator) for every orientation, legend variant and combination of the consumer's invalid and disabled markers, as a composed tree. Controls are not evaluated (their own contracts); their Field context is recorded as representative scenarios. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Field group container narrower than 28rem: the responsive orientation's @container rules do not apply (it lays out as vertical).", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011) for the controls of the scenarios: span roots with a hidden native input beside them."],
    deferred: [
      { context: "form behavior", note: "Validation, error messages, label association (htmlFor), aria-describedby wiring and FieldError rendering from errors are runtime and consumer behavior (Step 7)." },
      { context: "container width", note: "@md/field-group (responsive orientation) needs the container's rendered width (Step 7)." },
    ],
    notes: ["Label, title and error colors are inherited at rest (text-destructive on an invalid Field). Margins (FieldLegend mb-1.5, FieldDescription last: and nth-last-2:), widths and alignment are layout.", "FieldLabel is the Label component with field classes merged by cn (tailwind-merge): leading-snug replaces Label's leading-none."],
    // The control (a consumer component) and the title (data-slot=field-label, as the label) have no part selector.
    expectedScope: { fixedContexts: [], assumedPresent: ["part.control", "part.title"] },
    representative: fieldScenarios(code),
  }, options)
}

/** The parts each bound Figma set draws (Field, FieldLabel and the others are captured, not bound). */
const SET_PARTS: Record<string, readonly string[]> = { FieldTitle: ["part.title"], FieldDescription: ["part.description"], FieldError: ["part.error"], FieldLegend: ["part.legend"], FieldContent: ["part.content"] }

export const fieldFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "field", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

export const fieldFigmaReport = (input: ComponentInputs) => figmaParityReport(input, fieldFigmaAdapter)
