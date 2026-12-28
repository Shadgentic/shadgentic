// Combobox parity adapters: the pinned upstream combobox.tsx on Base UI Combobox. ComboboxInput renders
// an Input Group (input-group.tsx with Input and Button) holding the input and an inline-end addon
// with the trigger (an InputGroupButton rendering Combobox.Trigger) or the clear button;
// ComboboxChips, ComboboxChip (a Button as its remove control) and ComboboxChipsInput render the
// multiple-selection input; ComboboxContent renders a Portal, a Positioner and the Popup with the list.
// Class lists are built the way the components render them (cn of the reused components' classes with
// combobox.tsx's). Item states are the item's own attributes (data-highlighted while the input keeps
// focus, data-selected, data-disabled); the indicator span is mounted only while its item is selected.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE, INPUT_GROUP_SOURCE, INPUT_GROUP_SOURCES, loadInputGroupCode } from "./input-group.ts"
import { overlayAttrs, SIDES, type OverlayPlacement } from "./overlay.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const COMBOBOX_SOURCE = "apps/website/src/components/ui/combobox.tsx"
/** Upstream sources the Combobox evidence reads besides combobox.tsx (its cache key): the Input Group, Input and Button it renders. */
export const COMBOBOX_SOURCES = [INPUT_GROUP_SOURCE, ...INPUT_GROUP_SOURCES.filter((s) => s !== BUTTON_SOURCE), BUTTON_SOURCE]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
export const COMBOBOX_PROPERTIES: [string, string][] = [
  ...pairs("part.trigger-icon", "icon-size", "foreground-color"),
  ...pairs("part.chips", "radius", "border-width", "border-color", "background-color", "ring-width", "ring-color", "padding-inline-start", "padding-inline-end", "padding-block"),
  ...pairs("part.chip", "background-color", "foreground-color", "radius", "font-size", "font-weight", "gap", "padding-inline-start", "padding-inline-end", "opacity"),
  ...pairs("part.chip-remove", "opacity"),
  ...pairs("part.popup", "background-color", "foreground-color", "radius", "ring-width", "ring-color"),
  ...pairs("part.list", "padding-inline-start", "padding-inline-end", "padding-block"),
  ...pairs("part.empty", "foreground-color", "font-size", "padding-block"),
  ...pairs("part.label", "foreground-color", "font-size", "padding-inline-start", "padding-inline-end", "padding-block"),
  ...pairs("part.item", "font-size", "padding-inline-start", "padding-inline-end", "padding-block", "gap", "radius", "background-color", "foreground-color", "opacity"),
  ...pairs("part.item-indicator", "foreground-color"),
  ...pairs("part.separator", "background-color", "height"),
]

/** Optional parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const COMBOBOX_FIXED_PARTS = ["part.input-group", "part.clear", "part.chips", "part.empty", "part.group", "part.label", "part.item", "part.separator"].map((id) => ({
  id,
  reason: "Consumer-composed content: no compared declaration of combobox.tsx reads these parts' presence (the clear button only hides the trigger, a display not compared), so the part's absence changes no compared value of another part (exhaustive independence test). Chips and their remove buttons are enumerated, because the chips' and the chip's padding read them.",
}))

/** The requested placement: no compared declaration reads data-side or data-align (only enter animations; exhaustive independence test). */
export const COMBOBOX_FIXED_PROPS = [
  { id: "prop.side", value: "bottom", reason: "No compared declaration of combobox.tsx reads the popup's data-side (only its enter animations, which are not compared; exhaustive independence test)." },
  { id: "prop.align", value: "start", reason: "No rule of combobox.tsx reads data-align (exhaustive independence test)." },
]

export interface ComboboxLists {
  inputGroup: string[]
  input: string[]
  addon: string[]
  trigger: string[]
  triggerIcon: string[]
  clear: string[]
  chips: string[]
  chip: string[]
  chipRemove: string[]
  chipInput: string[]
  positioner: string[]
  popup: string[]
  list: string[]
  empty: string[]
  label: string[]
  item: string[]
  indicator: string[]
  separator: string[]
}
/** Plus Input Group's own root, for the equality scenario. */
export type ComboboxCode = ComponentCode & ComboboxLists & { inputGroupAlone: string[] }

const plain = (text: string, from: number, what: string) => {
  const m = /className="([^"]+)"/.exec(text.slice(from))
  if (from < 0 || !m) throw new Error(`${COMBOBOX_SOURCE}: no class list for ${what}.`)
  return m[1]!.split(/\s+/)
}

export async function loadComboboxCode(repo: string): Promise<ComboboxCode> {
  const text = readFileSync(join(repo, COMBOBOX_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, COMBOBOX_SOURCE, slot)
  const ig = await loadInputGroupCode(repo)
  const { cn } = codeTools(repo)
  const join_ = (...lists: (string[] | string)[]) => cn(...lists.map((l) => (typeof l === "string" ? l : l.join(" ")))).split(/\s+/).filter(Boolean)
  // ComboboxInput: <InputGroup className={cn("w-auto", className)}>; InputGroup merges cn(root, className).
  const inputGroupClass = /<InputGroup className=\{cn\("([^"]+)"/.exec(text)?.[1]
  // The trigger: <InputGroupButton size="icon-xs" variant="ghost" render={<ComboboxTrigger />} className="…">; Button renders
  // ComboboxTrigger with its classes, which merges cn("[&_svg…]:size-4", className).
  const triggerOwn = s("combobox-trigger")
  const triggerInGroup = /render=\{<ComboboxTrigger \/>\}[\s\S]*?className="([^"]+)"/.exec(text)?.[1]
  const chipRemove = /<ComboboxPrimitive\.ChipRemove[\s\S]*?className="([^"]+)"/.exec(text)?.[1]
  if (!inputGroupClass || !triggerInGroup || !chipRemove) throw new Error(`${COMBOBOX_SOURCE}: no input group, trigger or chip remove class list.`)
  const lists: ComboboxLists = {
    inputGroup: join_(ig.root, inputGroupClass),
    input: ig.input,
    addon: ig.addon("inline-end"),
    trigger: join_(triggerOwn, join_(ig.button("icon-xs"), triggerInGroup)),
    triggerIcon: plain(text, text.indexOf("<ChevronDownIcon"), "the trigger icon"),
    clear: ig.button("icon-xs"),
    chips: s("combobox-chips"),
    chip: s("combobox-chip"),
    chipRemove: join_(ig.buttonAlone("icon-xs"), chipRemove),
    chipInput: s("combobox-chip-input"),
    positioner: plain(text, text.indexOf("<ComboboxPrimitive.Positioner"), "the positioner"),
    popup: s("combobox-content"),
    list: s("combobox-list"),
    empty: s("combobox-empty"),
    label: s("combobox-label"),
    item: s("combobox-item"),
    indicator: plain(text, text.indexOf("<span", text.indexOf("<ComboboxPrimitive.ItemIndicator")), "the item indicator"),
    separator: s("combobox-separator"),
  }
  const code = await componentCode(repo, [...Object.values(lists), ig.root], undefined, { composition: true })
  return { ...code, ...lists, inputGroupAlone: ig.root }
}

export interface ComboboxShape extends OverlayPlacement {
  focusVisible: boolean
  invalid: boolean
  disabled: boolean
  highlighted: boolean
  selected: boolean
  itemDisabled: boolean
  empty: boolean
  chip: boolean
  chipRemove: boolean
}

/**
 * body > [input group > (input, addon > (trigger > svg, clear > svg)), chips > (chip > remove?,
 * chips input), hidden input, portal > positioner > popup > (empty, list > (group > (label, item >
 * indicator?), separator))]. The input group and the chips stand for the two input forms; no rule
 * relates them.
 */
export function comboboxTree(code: ComboboxCode, s: ComboboxShape): ElementSpec {
  const open: Record<string, string> = s.open ? { "data-popup-open": "", "data-pressed": "" } : {}
  const control: Record<string, string> = { ...(s.invalid ? { "aria-invalid": "true" } : {}), ...(s.disabled ? { disabled: "", "data-disabled": "" } : {}) }
  const focus: { focused?: boolean } = s.focusVisible ? { focused: true } : {}
  const combobox = { role: "combobox", "aria-expanded": String(s.open), "aria-haspopup": "listbox", "aria-autocomplete": "list" }
  const svg = (classes: string[] = [], part?: string): ElementSpec => ({ ...(part ? { part } : {}), tag: "svg", classes })
  const inputGroup: ElementSpec = {
    part: "part.input-group", tag: "div", classes: code.inputGroup, attrs: { "data-slot": "input-group", role: "group" },
    children: [
      // While open, Base UI inserts a visually hidden dismiss button first.
      ...(s.open ? [{ tag: "span", classes: [], attrs: { role: "button", "aria-label": "Dismiss" } }] : []),
      { tag: "input", classes: code.input, attrs: { "data-slot": "input-group-control", ...combobox, ...open, ...control }, ...focus },
      {
        tag: "div", classes: code.addon, attrs: { role: "group", "data-slot": "input-group-addon", "data-align": "inline-end" },
        children: [
          { part: "part.trigger", tag: "button", classes: code.trigger, attrs: { type: "button", role: "combobox", "aria-haspopup": "dialog", "aria-expanded": String(s.open), "data-slot": "input-group-button", "data-size": "icon-xs", ...open, ...(s.disabled ? { disabled: "", "data-disabled": "" } : {}) }, children: [svg(code.triggerIcon, "part.trigger-icon")] },
          { part: "part.clear", tag: "button", classes: code.clear, attrs: { type: "button", "data-slot": "combobox-clear", "data-size": "icon-xs", "data-visible": "", ...(s.disabled ? { disabled: "", "data-disabled": "" } : {}) }, children: [svg(["pointer-events-none"])] },
        ],
      },
    ],
  }
  // Base UI marks a disabled chip's remove button aria-disabled, not disabled (server markup).
  const disabledMarks: Record<string, string> = s.disabled ? { "data-disabled": "", "aria-disabled": "true" } : {}
  const chip: ElementSpec = {
    part: "part.chip", tag: "div", classes: code.chip, attrs: { "data-slot": "combobox-chip", tabindex: "-1", ...disabledMarks },
    children: s.chipRemove ? [{ part: "part.chip-remove", tag: "button", classes: code.chipRemove, attrs: { type: "button", tabindex: "-1", "data-slot": "combobox-chip-remove", ...(s.disabled ? disabledMarks : { "aria-disabled": "false" }) }, children: [svg(["pointer-events-none"])] }] : [],
  }
  const chips: ElementSpec = {
    part: "part.chips", tag: "div", classes: code.chips, attrs: { role: "toolbar", "data-slot": "combobox-chips" },
    children: [...(s.chip ? [chip] : []), { part: "part.chip-input", tag: "input", classes: code.chipInput, attrs: { "data-slot": "combobox-chip-input", ...combobox, ...open, ...control }, ...focus }],
  }
  const item: ElementSpec = {
    part: "part.item", tag: "div", classes: code.item,
    attrs: { "data-slot": "combobox-item", role: "option", "aria-selected": String(s.selected), ...(s.selected ? { "data-selected": "" } : {}), ...(s.highlighted ? { "data-highlighted": "" } : {}), ...(s.itemDisabled ? { "data-disabled": "", "aria-disabled": "true" } : {}) },
    children: s.selected ? [{ part: "part.item-indicator", tag: "span", classes: code.indicator, children: [svg(["pointer-events-none"])] }] : [],
  }
  const empty: Record<string, string> = s.empty ? { "data-empty": "" } : {}
  const popup: ElementSpec = {
    part: "part.popup", tag: "div", classes: code.popup, attrs: { "data-slot": "combobox-content", "data-chips": "false", ...overlayAttrs(s), ...empty },
    children: [
      { part: "part.empty", tag: "div", classes: code.empty, attrs: { "data-slot": "combobox-empty" } },
      {
        part: "part.list", tag: "div", classes: code.list, attrs: { "data-slot": "combobox-list", role: "listbox", ...empty },
        children: [
          { part: "part.group", tag: "div", classes: [], attrs: { "data-slot": "combobox-group", role: "group" }, children: [{ part: "part.label", tag: "div", classes: code.label, attrs: { "data-slot": "combobox-label" } }, item] },
          { part: "part.separator", tag: "div", classes: code.separator, attrs: { "data-slot": "combobox-separator", role: "separator", "aria-orientation": "horizontal" } },
        ],
      },
    ],
  }
  const hidden: ElementSpec = { tag: "input", classes: [], attrs: { "aria-hidden": "true", tabindex: "-1", ...(s.disabled ? { disabled: "" } : {}) } }
  return { tag: "body", classes: [], children: [inputGroup, chips, hidden, { tag: "div", classes: [], attrs: { "data-base-ui-portal": "" }, children: [{ tag: "div", classes: code.positioner, attrs: { role: "presentation", ...overlayAttrs(s), ...empty }, children: [popup] }] }] }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const comboboxShapeOf = (a: CanonicalAssignment): ComboboxShape => ({
  open: flag(a, "state:state.open"),
  side: a.props.get("prop.side")!,
  align: a.props.get("prop.align")!,
  focusVisible: flag(a, "state:state.focus-visible"),
  invalid: flag(a, "state:state.invalid"),
  disabled: flag(a, "prop:prop.disabled"),
  highlighted: flag(a, "state:state.highlighted"),
  selected: flag(a, "state:state.selected"),
  itemDisabled: flag(a, "prop:prop.item-disabled"),
  empty: flag(a, "state:state.empty"),
  chip: flag(a, "part:part.chip"),
  chipRemove: flag(a, "part:part.chip") && flag(a, "part:part.chip-remove"),
})

/** Compared only while rendered: the indicator while its item is selected, a chip's remove button inside a chip. */
const applies = (a: CanonicalAssignment, part: string) =>
  part === "part.item-indicator" ? flag(a, "state:state.selected") : part === "part.chip-remove" ? flag(a, "part:part.chip") && flag(a, "part:part.chip-remove") : part === "part.chip" ? flag(a, "part:part.chip") : true

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const base = (s: Partial<ComboboxShape> = {}): ComboboxShape => ({ open: true, side: "bottom", align: "start", focusVisible: false, invalid: false, disabled: false, highlighted: false, selected: true, itemDisabled: false, empty: false, chip: true, chipRemove: true, ...s })
const INPUT_GROUP_ROOT = ["height", "radius", "border-width", "border-color", "background-color", "ring-width", "ring-color", "opacity"]

/**
 * Representative scenarios: every requested side and align gives the same compared values; the
 * input group ComboboxInput renders equals Input Group's own root (w-auto only) in each control
 * state; the input group inside the popup (the popup's *:data-[slot=input-group] rules) against the
 * same group outside it; the trigger's background open (data-pressed) and closed.
 */
export function comboboxScenarios(code: ComboboxCode) {
  const LTR = { dark: false, dir: "ltr" } as never
  const of = (s: Partial<ComboboxShape>) => code.elements(comboboxTree(code, base(s)), LTR)
  const reference = of({})
  const values: Record<string, unknown>[] = []
  for (const side of SIDES)
    for (const align of ["start", "center", "end"]) {
      const m = of({ side, align })
      const differing = COMBOBOX_PROPERTIES.map(([p, q]) => `${p}|${q}`).filter((k) => json(m, k) !== json(reference, k))
      values.push({ scenario: "requested placement", side, align, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
    }
  const withGroup = (t: ElementSpec, classes: string[]): ElementSpec => ({ ...t, children: [{ ...t.children![0]!, classes }, ...t.children!.slice(1)] })
  for (const state of [{}, { focusVisible: true }, { invalid: true }, { disabled: true }] as Partial<ComboboxShape>[]) {
    const tree = comboboxTree(code, base({ open: false, ...state }))
    const combobox = code.elements(tree, LTR)
    const alone = code.elements(withGroup(tree, code.inputGroupAlone), LTR)
    const differing = INPUT_GROUP_ROOT.filter((q) => json(combobox, `part.input-group|${q}`) !== json(alone, `part.input-group|${q}`))
    values.push({ scenario: "ComboboxInput's input group against Input Group's root", state: Object.keys(state)[0] ?? "rest", status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
  }
  for (const dark of [false, true]) {
    const tree = comboboxTree(code, base({}))
    const group = tree.children![0]!
    const inPopup = structuredTreeWithGroupInPopup(tree, { ...group, part: "part.popup-input-group" })
    const m = code.elements(inPopup, { dark, dir: "ltr" } as never)
    values.push({ scenario: "input group inside the popup", dark, status: "recorded", ...Object.fromEntries(["height", "border-color", "background-color"].map((q) => [q, { inPopup: json(m, `part.popup-input-group|${q}`), outside: json(m, `part.input-group|${q}`) }])) })
  }
  for (const open of [false, true]) {
    const m = code.elements(comboboxTree(code, base({ open })), LTR)
    values.push({ scenario: "trigger background", open, status: "recorded", background: json(m, "part.trigger|background-color") })
  }
  return { coverage: "representative", values }
}

/** The tree with an input group as the popup's first child (ComboboxContent holding a ComboboxInput). */
function structuredTreeWithGroupInPopup(tree: ElementSpec, group: ElementSpec): ElementSpec {
  const visit = (t: ElementSpec): ElementSpec => (t.part === "part.popup" ? { ...t, children: [group, ...t.children!] } : t.children ? { ...t, children: t.children.map(visit) } : t)
  return visit(tree)
}

export function comboboxCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComboboxCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: COMBOBOX_PROPERTIES, labels: { noParts: "input", noStates: "closed" }, classes: () => [], tree: (a) => comboboxTree(code, comboboxShapeOf(a)), applies, expectedFlags: ["dark", "disabled", "disabled", "expanded", "focusVisible", "hover", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream combobox.tsx with the input-group.tsx, input.tsx and button.tsx classes it renders, merged as cn merges them) of ComboboxInput's input group with its trigger and clear button, the chips container with a chip and its remove button and the chips input, Base UI's hidden input, and the popup in its portal and positioner with the empty message, a group with its label and an item with (while selected) its indicator, and a separator, as a composed tree, over every combination of open, focus-visible, invalid, disabled, hover, highlighted, selected, item-disabled and empty, with and without a chip and its remove button, in both color modes and directions, at the canonical Menu (Default) and Menu Accent (Subtle) configuration. Typing, filtering, highlighting, selection, chips, positioning and form behavior are Base UI runtime. Not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size; Menu Default and Menu Accent Subtle (combobox.tsx carries the stripped cn-menu-target and cn-menu-translucent markers and its tokens alias the menu tokens, DSC-114).",
      "Base UI 1.9.0 Combobox attributes, identical in 1.6.0 except the popup's data-anchor-hidden (DSC-006, OI-011); the input keeps focus while an item is highlighted (data-highlighted, aria-activedescendant).",
      "The input group and the chips stand for the two input forms in one tree; one group with one label and one item, one separator and the empty message in the enumeration; further options are independent siblings (representative scenario).",
    ],
    deferred: [
      { context: "interaction", note: "Typing, filtering (built in or external through filter and filteredItems), highlighting, Enter, Escape, arrow keys, selection, multiple selection, chip navigation and removal, clearing, IME composition and focus management are Base UI runtime (Step 7)." },
      { context: "positioning", note: "Side, alignment, offsets, collision avoidance, the anchor (the input or the chips container), the available height and width and the anchor width are runtime geometry (Step 7)." },
      { context: "forms", note: "The hidden input's value serialization, name, required and disabled, and form submission are runtime (Step 7)." },
    ],
    notes: [
      "The chips container's focus ring (focus-within:border-ring, focus-within:ring-3, focus-within:ring-ring/50) needs :focus-within, which the evaluator does not read (OI-014): the code values at focus-visible stay the rest values.",
      "A disabled chip's remove button carries aria-disabled, not the disabled attribute (Base UI server markup), so the chip's has-disabled:opacity-50 does not apply (DSC-124).",
      "The input group, the input and the trigger and clear buttons are the Input Group, Input and Button components with combobox.tsx's classes merged in; they are slots compared through the representative equality scenario, not enumerated values.",
      "shadow-md, the popup's widths and maximum height, the list's maximum height, scrolling and overscroll, the chip's height (calc(--spacing(5.25))), the separator's negative margins and the indicator's absolute position (right-2) are outside the property vocabulary and not compared.",
      "The items' inline padding is physical (pl-1.5 pr-8) and the indicator sits at right-2 in both directions (OI-002).",
      "Enter and exit animations are declarations, not compared.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.trigger", "part.trigger-icon", "part.chip-input", "part.item-indicator"] },
    representative: comboboxScenarios(code),
    fixedParts: COMBOBOX_FIXED_PARTS,
    fixedProps: COMBOBOX_FIXED_PROPS,
  }, options)
}

// Figma: the parts each set draws.
const SET_PARTS: Record<string, readonly string[]> = {
  ComboboxInput: ["part.trigger-icon"],
  ComboboxChips: ["part.chips"],
  ComboboxChip: ["part.chip", "part.chip-remove"],
  ComboboxContent: ["part.popup", "part.list"],
  ComboboxGroup: ["part.group"],
  ComboboxLabel: ["part.label"],
  ComboboxItem: ["part.item", "part.item-indicator"],
  ComboboxEmpty: ["part.empty"],
  ComboboxSeparator: ["part.separator"],
}
const UNOBSERVED_FOREGROUND = new Set(["part.popup", "part.item-indicator", "part.trigger-icon"])

export const comboboxFigmaAdapter: FigmaParityAdapter = {
  properties: COMBOBOX_PROPERTIES,
  unsupported: { "foreground-color": "Not observed for the popup (its list slot holds instances whose text is not the popup's own), the trigger icon and the item indicator (icon instances whose vector strokes the capture does not record)." },
  labels: { noParts: "input", noStates: "default" },
  observe: (o, part, property) => (property === "foreground-color" && UNOBSERVED_FOREGROUND.has(part) ? undefined : figmaValue(o, part, property, { framePadding: true, ringFromStroke: ["part.popup"] })),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

export const comboboxFigmaReport = (input: ComponentInputs) => figmaParityReport(input, comboboxFigmaAdapter)
