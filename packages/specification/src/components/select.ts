// Select parity adapters: the pinned upstream select.tsx on Base UI Select. Select is the Root (no
// element; Base UI renders a hidden input after the trigger for forms); SelectTrigger is a combobox
// button holding SelectValue and the chevron (Select.Icon rendered as the svg); SelectContent renders
// a Portal, a Positioner and the Popup with the scroll-up button, the List and the scroll-down button.
// Item states are the item's own attributes (data-highlighted with focus on the highlighted item,
// data-selected, data-disabled); the indicator span is mounted only while its item is selected.
// With alignItemWithTrigger (the default) the positioner and popup carry data-side="none".

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { FIELD_SOURCE, fieldClasses } from "./field.ts"
import { overlayAttrs, SIDES, type OverlayPlacement } from "./overlay.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const SELECT_SOURCE = "apps/website/src/components/ui/select.tsx"
/** Upstream sources the Select evidence reads besides select.tsx (its cache key): the Field context scenario. */
export const SELECT_SOURCES = [FIELD_SOURCE]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
export const SELECT_PROPERTIES: [string, string][] = [
  ...pairs("part.trigger", "height", "radius", "border-width", "border-color", "background-color", "padding-inline-start", "padding-inline-end", "padding-block", "gap", "font-size", "ring-width", "ring-color", "opacity"),
  ...pairs("part.value", "foreground-color"),
  ...pairs("part.icon", "icon-size", "foreground-color"),
  ...pairs("part.popup", "background-color", "foreground-color", "radius", "ring-width", "ring-color"),
  ...pairs("part.scroll-up-button", "background-color", "padding-block"),
  ...pairs("part.scroll-down-button", "background-color", "padding-block"),
  ...pairs("part.group", "padding-inline-start", "padding-inline-end", "padding-block"),
  ...pairs("part.label", "font-size", "foreground-color", "padding-inline-start", "padding-inline-end", "padding-block"),
  ...pairs("part.item", "font-size", "padding-inline-start", "padding-inline-end", "padding-block", "gap", "radius", "background-color", "foreground-color", "opacity"),
  ...pairs("part.item-indicator", "foreground-color"),
  ...pairs("part.separator", "background-color", "height"),
]

/** Optional parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const SELECT_FIXED_PARTS = ["part.scroll-up-button", "part.scroll-down-button", "part.group", "part.label", "part.item", "part.separator"].map((id) => ({
  id,
  reason: "Consumer-composed options and runtime-mounted scroll buttons: no rule of select.tsx reads another part's presence (no :has or sibling selector; the item's last-child rule reads only the item's own children), so the part's absence changes no compared value of another part (exhaustive independence test).",
}))

/** The requested placement: no rule reads data-side or data-align except enter animations (exhaustive independence test). */
export const SELECT_FIXED_PROPS = [
  { id: "prop.side", value: "bottom", reason: "No compared declaration of select.tsx reads the popup's data-side (only its enter animations, which are not compared), aligned with the trigger (data-side none) or not (exhaustive independence test)." },
  { id: "prop.align", value: "center", reason: "No rule of select.tsx reads data-align (exhaustive independence test)." },
]

export interface SelectLists {
  trigger: string[]
  value: string[]
  icon: string[]
  positioner: string[]
  popup: string[]
  scrollUp: string[]
  scrollDown: string[]
  group: string[]
  label: string[]
  item: string[]
  itemText: string[]
  indicator: string[]
  separator: string[]
}
export type SelectCode = ComponentCode & SelectLists & { field: { vertical: string[] } }

const plain = (text: string, from: number, what: string) => {
  const m = /className="([^"]+)"/.exec(text.slice(from))
  if (from < 0 || !m) throw new Error(`${SELECT_SOURCE}: no class list for ${what}.`)
  return m[1]!.split(/\s+/)
}

export async function loadSelectCode(repo: string): Promise<SelectCode> {
  const text = readFileSync(join(repo, SELECT_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, SELECT_SOURCE, slot)
  const lists: SelectLists = {
    trigger: s("select-trigger"),
    value: s("select-value"),
    icon: plain(text, text.indexOf("<ChevronDownIcon"), "the trigger icon"),
    positioner: plain(text, text.indexOf("<SelectPrimitive.Positioner"), "the positioner"),
    popup: s("select-content"),
    scrollUp: s("select-scroll-up-button"),
    scrollDown: s("select-scroll-down-button"),
    group: s("select-group"),
    label: s("select-label"),
    item: s("select-item"),
    itemText: plain(text, text.indexOf("<SelectPrimitive.ItemText"), "the item text"),
    indicator: plain(text, text.indexOf("<span", text.indexOf("<SelectPrimitive.ItemIndicator")), "the item indicator"),
    separator: s("select-separator"),
  }
  const field = { vertical: fieldClasses(repo).field("vertical") }
  const code = await componentCode(repo, [...Object.values(lists), field.vertical], undefined, { composition: true })
  return { ...code, ...lists, field }
}

export interface SelectShape extends OverlayPlacement {
  size: string
  /** alignItemWithTrigger (default true): the positioner and popup carry data-side="none". */
  aligned: boolean
  placeholder: boolean
  focusVisible: boolean
  disabled: boolean
  invalid: boolean
  highlighted: boolean
  selected: boolean
  itemDisabled: boolean
}

/**
 * body > [trigger > (value, icon), hidden input, portal > positioner > popup > (scroll-up > svg,
 * list > (group > (label, item > (item text, indicator? > svg)), separator), scroll-down > svg)].
 */
export function selectTree(code: SelectCode, s: SelectShape): ElementSpec {
  const slot = (name: string) => ({ "data-slot": `select-${name}` })
  const open: Record<string, string> = s.open ? { "data-popup-open": "" } : {}
  const placement = overlayAttrs({ open: s.open, side: s.aligned ? "none" : s.side, align: s.align })
  const trigger: ElementSpec = {
    part: "part.trigger",
    tag: "button",
    classes: code.trigger,
    attrs: {
      type: "button", role: "combobox", "aria-haspopup": "listbox", "aria-expanded": String(s.open), ...slot("trigger"), "data-size": s.size,
      tabindex: s.disabled ? "-1" : "0",
      ...(s.open ? { "data-popup-open": "", "data-pressed": "" } : {}),
      ...(s.placeholder ? { "data-placeholder": "" } : {}),
      ...(s.disabled ? { disabled: "", "data-disabled": "" } : {}),
      ...(s.invalid ? { "aria-invalid": "true" } : {}),
    },
    ...(s.focusVisible ? { focused: true } : {}),
    children: [
      { part: "part.value", tag: "span", classes: code.value, attrs: { ...slot("value"), ...(s.placeholder ? { "data-placeholder": "" } : {}) } },
      { part: "part.icon", tag: "svg", classes: code.icon, attrs: { "aria-hidden": "true", ...open } },
    ],
  }
  const item: ElementSpec = {
    part: "part.item",
    tag: "div",
    classes: code.item,
    attrs: {
      ...slot("item"), role: "option", "aria-selected": String(s.selected), tabindex: s.open && s.highlighted ? "0" : "-1",
      ...(s.selected ? { "data-selected": "" } : {}),
      ...(s.highlighted ? { "data-highlighted": "" } : {}),
      ...(s.itemDisabled ? { "data-disabled": "", "aria-disabled": "true" } : {}),
    },
    ...(s.highlighted ? { focused: true } : {}),
    children: [
      { part: "part.item-text", tag: "div", classes: code.itemText },
      // Base UI mounts the indicator (and its check icon) only while the item is selected.
      ...(s.selected ? [{ part: "part.item-indicator", tag: "span", classes: code.indicator, attrs: { "aria-hidden": "true" }, children: [{ tag: "svg", classes: ["pointer-events-none"] }] }] : []),
    ],
  }
  const scroll = (part: string, name: string, classes: string[], direction: string): ElementSpec => ({ part, tag: "div", classes, attrs: { ...slot(name), "aria-hidden": "true", "data-direction": direction, "data-visible": "", "data-side": s.aligned ? "none" : s.side }, children: [{ tag: "svg", classes: [] }] })
  const popup: ElementSpec = {
    part: "part.popup",
    tag: "div",
    classes: code.popup,
    attrs: { ...slot("content"), "data-align-trigger": String(s.aligned), role: "presentation", ...placement },
    children: [
      scroll("part.scroll-up-button", "scroll-up-button", code.scrollUp, "up"),
      {
        tag: "div",
        classes: [],
        attrs: { role: "listbox" },
        children: [
          { part: "part.group", tag: "div", classes: code.group, attrs: { ...slot("group"), role: "group" }, children: [{ part: "part.label", tag: "div", classes: code.label, attrs: slot("label") }, item] },
          { part: "part.separator", tag: "div", classes: code.separator, attrs: { ...slot("separator"), role: "separator", "aria-orientation": "horizontal" } },
        ],
      },
      scroll("part.scroll-down-button", "scroll-down-button", code.scrollDown, "down"),
    ],
  }
  const hidden: ElementSpec = { tag: "input", classes: [], attrs: { "aria-hidden": "true", tabindex: "-1", ...(s.disabled ? { disabled: "" } : {}) } }
  return { tag: "body", classes: [], children: [trigger, hidden, { tag: "div", classes: [], attrs: { "data-base-ui-portal": "" }, children: [{ tag: "div", classes: code.positioner, attrs: { role: "presentation", ...placement }, children: [popup] }] }] }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true
/** The indicator is compared only while mounted (its item selected). */
const applies = (a: CanonicalAssignment, part: string) => part !== "part.item-indicator" || flag(a, "state:state.selected")

export const selectShapeOf = (a: CanonicalAssignment): SelectShape => ({
  open: flag(a, "state:state.open"),
  side: a.props.get("prop.side")!,
  align: a.props.get("prop.align")!,
  size: a.props.get("prop.size")!,
  aligned: true,
  placeholder: flag(a, "state:state.placeholder"),
  focusVisible: flag(a, "state:state.focus-visible"),
  disabled: flag(a, "prop:prop.disabled"),
  invalid: flag(a, "state:state.invalid"),
  highlighted: flag(a, "state:state.highlighted"),
  selected: flag(a, "state:state.selected"),
  itemDisabled: flag(a, "prop:prop.item-disabled"),
})

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const base = (s: Partial<SelectShape> = {}): SelectShape => ({ open: true, side: "bottom", align: "center", size: "default", aligned: true, placeholder: false, focusVisible: false, disabled: false, invalid: false, highlighted: false, selected: true, itemDisabled: false, ...s })

/**
 * Representative scenarios: every compared value is the same for every requested side and align,
 * aligned with the trigger or not (Base UI resolves the actual placement at runtime); the trigger
 * inside an invalid Field (text-destructive on the Field, inherited by the value) against the
 * trigger alone; and two selected items with multiple (no rule relates items).
 */
export function selectScenarios(code: SelectCode) {
  const LTR = { dark: false, dir: "ltr" } as const
  const of = (s: Partial<SelectShape>) => code.elements(selectTree(code, base(s)), LTR as never)
  const reference = of({})
  const values: Record<string, unknown>[] = []
  for (const aligned of [true, false])
    for (const side of SIDES)
      for (const align of ["start", "center", "end"]) {
        const m = of({ side, align, aligned })
        const differing = SELECT_PROPERTIES.map(([part, property]) => `${part}|${property}`).filter((k) => json(m, k) !== json(reference, k))
        values.push({ scenario: "requested placement", aligned, side, align, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
      }
  for (const placeholder of [false, true]) {
    const tree = selectTree(code, base({ placeholder, selected: false }))
    const field: ElementSpec = { tag: "body", classes: [], children: [{ tag: "div", classes: code.field.vertical, attrs: { role: "group", "data-slot": "field", "data-orientation": "vertical", "data-invalid": "true" }, children: tree.children!.slice(0, 2) }, ...tree.children!.slice(2)] }
    const inField = code.elements(field, LTR as never)
    const alone = code.elements(tree, LTR as never)
    values.push({ scenario: "trigger in an invalid Field", placeholder, status: "recorded", inField: { value: json(inField, "part.value|foreground-color"), icon: json(inField, "part.icon|foreground-color"), border: json(inField, "part.trigger|border-color") }, alone: { value: json(alone, "part.value|foreground-color"), icon: json(alone, "part.icon|foreground-color"), border: json(alone, "part.trigger|border-color") } })
  }
  // A second selected item beside the first (multiple): the group holds both.
  const withSecond = (t: ElementSpec): ElementSpec => (t.part === "part.group" ? { ...t, children: [...t.children!, { ...t.children![1]!, part: "part.second-item" }] } : { ...t, ...(t.children ? { children: t.children.map(withSecond) } : {}) })
  const one = code.elements(selectTree(code, base({ selected: true })), LTR as never)
  const m = code.elements(withSecond(selectTree(code, base({ selected: true }))), LTR as never)
  const differing = SELECT_PROPERTIES.filter(([p]) => p === "part.item").map(([, q]) => q).filter((q) => json(m, `part.second-item|${q}`) !== json(one, `part.item|${q}`))
  values.push({ scenario: "second selected item (multiple)", status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
  return { coverage: "representative", values }
}

export function selectCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: SelectCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: SELECT_PROPERTIES, labels: { noParts: "options", noStates: "closed" }, classes: () => [], tree: (a) => selectTree(code, selectShapeOf(a)), applies, expectedFlags: ["dark", "disabled", "disabled", "expanded", "focusVisible", "hover", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream select.tsx) of the trigger with its value and chevron, Base UI's hidden input, and the popup in its portal and positioner with both scroll buttons, a group with its label, an item with its text and (while selected) its indicator, and a separator, as a composed tree, over both trigger sizes and every combination of open, placeholder, hover, focus-visible, disabled, invalid, highlighted, selected and item-disabled, in both color modes and directions, at the canonical Menu (Default) and Menu Accent (Subtle) configuration. Opening, highlighting, typeahead, selection, scrolling, positioning and form behavior are Base UI runtime. Not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size; Menu Default and Menu Accent Subtle (the only configuration the pinned code realizes, DSC-114).",
      "Base UI 1.9.0 Select attributes, identical in 1.6.0 (DSC-006, OI-011); the highlighted item holds focus (:focus); the popup is aligned with the trigger (data-side none) unless a scenario says otherwise.",
      "One group with one label and one item, one separator and both scroll buttons in the enumeration; further options are independent siblings (representative scenario).",
    ],
    deferred: [
      { context: "interaction", note: "Opening, highlighting, focus movement, arrow keys, Home and End, typeahead on the trigger and in the list, selection, multiple selection, Escape and outside dismissal, and focus restoration are Base UI runtime (Step 7)." },
      { context: "positioning and scrolling", note: "Aligning the selected item with the trigger, side and alignment, offsets, collision avoidance, the available height, the anchor width, scroll-button mounting and scrolling are runtime geometry (Step 7)." },
      { context: "forms", note: "The hidden input's value serialization, name, required and disabled, form submission, constraint validation and the Field context attributes (data-valid, data-invalid, data-touched, data-dirty, data-filled, data-focused) are runtime (Step 7)." },
    ],
    notes: [
      "shadow-md, the popup's widths (w-(--anchor-width), min-w-36), max-h-(--available-height), the separator's negative margins, the trigger's whitespace and line clamp, and the indicator's absolute position (right-2) are outside the property vocabulary and not compared.",
      "The trigger's and items' inline padding is physical (pl-2.5 pr-2 on the trigger, pl-1.5 pr-8 on items) and the indicator sits at right-2 in both directions (OI-002).",
      "The check icon's size comes from the item's descendant svg rule (size-4); the evaluator reads svg rules for direct children only, so it is not compared; the indicator's color is.",
      "data-pressed is set on the trigger while the popup is open; no rule reads it.",
      "The selected value's color is inherited: the trigger declares none (globals.css sets text-foreground on the body, outside the evaluated sources), so it is not represented; the placeholder's is declared (data-placeholder:text-muted-foreground).",
      "Enter and exit animations are declarations, not compared.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.item-text", "part.item-indicator"] },
    representative: selectScenarios(code),
    fixedParts: SELECT_FIXED_PARTS,
    fixedProps: SELECT_FIXED_PROPS,
  }, options)
}

// Figma: each set draws one part (the trigger set its value and icon too).
const SET_PARTS: Record<string, readonly string[]> = {
  SelectTrigger: ["part.trigger", "part.value", "part.icon"],
  SelectValue: ["part.value"],
  SelectContent: ["part.popup"],
  SelectGroup: ["part.group"],
  SelectLabel: ["part.label"],
  SelectItem: ["part.item", "part.item-indicator"],
  SelectSeparator: ["part.separator"],
  SelectScrollUpButton: ["part.scroll-up-button"],
  SelectScrollDownButton: ["part.scroll-down-button"],
}
const UNOBSERVED_FOREGROUND = new Set(["part.popup", "part.icon", "part.item-indicator"])

export const selectFigmaAdapter: FigmaParityAdapter = {
  properties: SELECT_PROPERTIES,
  unsupported: { "foreground-color": "Not observed for the popup (its children slot holds instances whose text is not the popup's own), the trigger icon and the item indicator (icon instances whose vector strokes the capture does not record)." },
  labels: { noParts: "options", noStates: "default" },
  observe: (o, part, property) => (property === "foreground-color" && UNOBSERVED_FOREGROUND.has(part) ? undefined : figmaValue(o, part, property, { framePadding: true, ringFromStroke: ["part.popup"] })),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

export const selectFigmaReport = (input: ComponentInputs) => figmaParityReport(input, selectFigmaAdapter)
