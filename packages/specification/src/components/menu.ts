// Shared structure of the two menus (Step 6e-3): Dropdown Menu on Base UI Menu and Context Menu on
// Base UI ContextMenu, which reuses Menu's Popup, items, indicators and submenu parts. The upstream
// wrappers are independent files with their own class lists; this module builds the composed tree
// both read. The Root renders no element; the trigger stays where the consumer placed it, and each
// popup (the menu's and the submenu's) is rendered through its own Portal and Positioner at the end
// of the body. Item states are the element's own attributes: Base UI sets data-highlighted and moves
// focus to the highlighted item (the styles key on :focus), data-disabled, and data-checked or
// data-unchecked; a submenu trigger carries data-popup-open while its submenu is open.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { findLayer, overlayAttrs, placementOf, withLayer, type OverlayPlacement } from "./overlay.ts"
import { figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

const ITEM: [string, string][] = ["font-size", "padding-inline-start", "padding-inline-end", "padding-block", "gap", "radius", "background-color", "foreground-color"].map((p) => ["", p])
const surface = (part: string): [string, string][] => ["background-color", "foreground-color", "radius", "padding-inline-start", "padding-inline-end", "padding-block", "ring-width", "ring-color"].map((p) => [part, p])

/** Compared parts and properties (the contracts' bound properties). */
export const MENU_PROPERTIES: [string, string][] = [
  ...surface("part.popup"),
  ["part.label", "font-size"], ["part.label", "font-weight"], ["part.label", "foreground-color"],
  ["part.label", "padding-inline-start"], ["part.label", "padding-inline-end"], ["part.label", "padding-block"],
  ["part.separator", "background-color"], ["part.separator", "height"],
  ["part.shortcut", "font-size"], ["part.shortcut", "foreground-color"],
  ["part.item-icon", "icon-size"], ["part.sub-chevron", "icon-size"],
  ...(["part.item", "part.checkbox-item", "part.radio-item"] as const).flatMap((part) => [...ITEM.map(([, p]) => [part, p] as [string, string]), [part, "opacity"] as [string, string]]),
  ...ITEM.map(([, p]) => ["part.sub-trigger", p] as [string, string]),
  ["part.checkbox-indicator", "foreground-color"], ["part.radio-indicator", "foreground-color"],
  ...surface("part.sub-popup"),
]

/** Optional parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const MENU_FIXED_PARTS = ["part.group", "part.label", "part.item", "part.shortcut", "part.separator", "part.checkbox-item", "part.radio-group", "part.radio-item", "part.sub-trigger", "part.sub-popup"].map((id) => ({
  id,
  reason: "Consumer-composed menu content: no rule of either menu reads another part's presence (no :has, sibling or position selector), so the part's absence changes no compared value of another part (exhaustive independence test).",
}))

export interface MenuLists {
  trigger: string[]
  positioner: string[]
  popup: string[]
  label: string[]
  item: string[]
  shortcut: string[]
  separator: string[]
  checkboxItem: string[]
  checkboxIndicator: string[]
  radioItem: string[]
  radioIndicator: string[]
  subTrigger: string[]
  subChevron: string[]
  subPopup: string[]
}
export type MenuCode = ComponentCode & MenuLists & { slug: string; indicatorSlots: boolean }

/** A plain `className="…"` list after `from`, or a thrown error naming what is missing. */
function plainClasses(text: string, file: string, from: number, what: string): string[] {
  const m = /className="([^"]+)"/.exec(text.slice(from))
  if (!m) throw new Error(`${file}: no class list for ${what}.`)
  return m[1]!.split(/\s+/)
}

/** Reads both menus' class lists from the pinned upstream file (the two files share their shape). */
export async function loadMenuCode(repo: string, file: string, slug: string, subContentLiteral: (text: string) => string[]): Promise<MenuCode> {
  const text = readFileSync(join(repo, file), "utf8")
  const s = (slot: string) => slotLiterals(text, file, slot)
  const { cn } = codeTools(repo)
  const positioner = plainClasses(text, file, text.indexOf("Positioner"), "the positioner")
  const indicator = (kind: string) => {
    const at = text.indexOf(`${kind}ItemIndicator`)
    const span = text.lastIndexOf("<span", at)
    return plainClasses(text, file, span, `the ${kind} item indicator`)
  }
  const chevron = /<ChevronRightIcon className="([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  if (!chevron) throw new Error(`${file}: no sub-trigger chevron.`)
  const popup = s(`${slug}-content`)
  // SubContent renders Content with its own className: cn(content classes, sub classes).
  const subPopup = cn(popup.join(" "), subContentLiteral(text).join(" ")).split(/\s+/)
  const triggerAt = text.indexOf(`data-slot="${slug}-trigger"`)
  const trigger = /className=\{cn\(/.test(text.slice(triggerAt, text.indexOf("/>", triggerAt))) ? s(`${slug}-trigger`) : []
  const lists: MenuLists = {
    trigger,
    positioner,
    popup,
    label: s(`${slug}-label`),
    item: s(`${slug}-item`),
    shortcut: s(`${slug}-shortcut`),
    separator: s(`${slug}-separator`),
    checkboxItem: s(`${slug}-checkbox-item`),
    checkboxIndicator: indicator("Checkbox"),
    radioItem: s(`${slug}-radio-item`),
    radioIndicator: indicator("Radio"),
    subTrigger: s(`${slug}-sub-trigger`),
    subChevron: chevron,
    subPopup,
  }
  const code = await componentCode(repo, Object.values(lists), undefined, { composition: true })
  return { ...code, ...lists, slug, indicatorSlots: text.includes(`data-slot="${slug}-checkbox-item-indicator"`) }
}

export interface MenuShape extends OverlayPlacement {
  variant: string
  highlighted: boolean
  disabled: boolean
  checked: boolean
  submenuOpen: boolean
  /** Representative scenarios: data-inset on labels and items. */
  inset?: boolean
}

/** The item states every item kind carries (one highlighted item at a time at runtime; the values of different items are independent). */
const itemAttrs = (s: MenuShape): Record<string, string> => ({
  tabindex: "-1",
  ...(s.highlighted ? { "data-highlighted": "" } : {}),
  ...(s.disabled ? { "data-disabled": "", "aria-disabled": "true" } : {}),
  ...(s.inset ? { "data-inset": "true" } : {}),
})
const checkAttrs = (checked: boolean): Record<string, string> => (checked ? { "data-checked": "", "aria-checked": "true" } : { "data-unchecked": "", "aria-checked": "false" })

/**
 * body > [trigger, portal > positioner > popup > (group > (label, item > (svg, shortcut)), separator,
 * checkbox-item > indicator, radio-group > radio-item > indicator, sub-trigger > chevron),
 * portal > positioner > sub-popup].
 */
export function menuTree(code: MenuCode, s: MenuShape): ElementSpec {
  const slot = (name: string) => ({ "data-slot": `${code.slug}-${name}` })
  const focus = s.highlighted ? { focused: true } : {}
  const indicator = (part: string, kind: string, classes: string[]): ElementSpec => ({
    part,
    tag: "span",
    classes,
    attrs: code.indicatorSlots ? slot(`${kind}-item-indicator`) : {},
    // Base UI renders the indicator (and its icon) only while checked.
    children: s.checked ? [{ tag: "span", classes: [], attrs: { "data-checked": "" }, children: [{ tag: "svg", classes: [] }] }] : [],
  })
  const popup: ElementSpec = {
    part: "part.popup",
    tag: "div",
    classes: code.popup,
    attrs: { ...slot("content"), role: "menu", tabindex: "-1", ...overlayAttrs(s) },
    children: [
      {
        part: "part.group",
        tag: "div",
        classes: [],
        attrs: { ...slot("group"), role: "group" },
        children: [
          { part: "part.label", tag: "div", classes: code.label, attrs: { ...slot("label"), ...(s.inset ? { "data-inset": "true" } : {}) } },
          {
            part: "part.item",
            tag: "div",
            classes: code.item,
            attrs: { ...slot("item"), role: "menuitem", "data-variant": s.variant, ...itemAttrs(s) },
            ...focus,
            children: [{ part: "part.item-icon", tag: "svg", classes: [] }, { part: "part.shortcut", tag: "span", classes: code.shortcut, attrs: slot("shortcut") }],
          },
        ],
      },
      { part: "part.separator", tag: "div", classes: code.separator, attrs: { ...slot("separator"), role: "separator", "aria-orientation": "horizontal" } },
      { part: "part.checkbox-item", tag: "div", classes: code.checkboxItem, attrs: { ...slot("checkbox-item"), role: "menuitemcheckbox", ...checkAttrs(s.checked), ...itemAttrs(s) }, ...focus, children: [indicator("part.checkbox-indicator", "checkbox", code.checkboxIndicator)] },
      {
        part: "part.radio-group",
        tag: "div",
        classes: [],
        attrs: { ...slot("radio-group"), role: "group" },
        children: [{ part: "part.radio-item", tag: "div", classes: code.radioItem, attrs: { ...slot("radio-item"), role: "menuitemradio", ...checkAttrs(s.checked), ...itemAttrs(s) }, ...focus, children: [indicator("part.radio-indicator", "radio", code.radioIndicator)] }],
      },
      {
        part: "part.sub-trigger",
        tag: "div",
        classes: code.subTrigger,
        attrs: { ...slot("sub-trigger"), role: "menuitem", "aria-haspopup": "menu", "aria-expanded": String(s.submenuOpen), ...(s.submenuOpen ? { "data-popup-open": "" } : {}), ...itemAttrs(s) },
        ...focus,
        children: [{ part: "part.sub-chevron", tag: "svg", classes: code.subChevron }],
      },
    ],
  }
  const sub: OverlayPlacement = { open: s.submenuOpen, side: "right", align: "start" }
  const subPopup: ElementSpec = { part: "part.sub-popup", tag: "div", classes: code.subPopup, attrs: { ...slot("sub-content"), role: "menu", tabindex: "-1", ...overlayAttrs(sub) } }
  const portal = (positioned: ElementSpec, p: OverlayPlacement): ElementSpec => ({ tag: "div", classes: [], attrs: { "data-base-ui-portal": "" }, children: [{ tag: "div", classes: code.positioner, attrs: { role: "presentation", ...overlayAttrs(p) }, children: [positioned] }] })
  return { tag: "body", classes: [], children: [triggerOf(code, s.open), portal(popup, s), portal(subPopup, sub)] }
}

/** The trigger: a button for Dropdown Menu (aria-haspopup=menu), the consumer's area (a div) for Context Menu. */
function triggerOf(code: MenuCode, open: boolean): ElementSpec {
  const popupOpen: Record<string, string> = open ? { "data-popup-open": "" } : {}
  return code.slug === "dropdown-menu"
    ? { part: "part.trigger", tag: "button", classes: code.trigger, attrs: { type: "button", "data-slot": "dropdown-menu-trigger", "aria-haspopup": "menu", "aria-expanded": String(open), ...popupOpen } }
    : { part: "part.trigger", tag: "div", classes: code.trigger, attrs: { "data-slot": "context-menu-trigger", ...popupOpen } }
}

/** The menu shape of an assignment (the item states apply to every item kind). */
export function menuShapeOf(a: CanonicalAssignment): MenuShape {
  return {
    ...placementOf(a),
    variant: a.props.get("prop.variant")!,
    highlighted: a.variables.get("state:state.highlighted") === true,
    disabled: a.variables.get("prop:prop.disabled") === true,
    checked: a.variables.get("state:state.checked") === true,
    submenuOpen: a.variables.get("state:state.submenu-open") === true,
  }
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const base = (s: Partial<MenuShape> = {}): MenuShape => ({ open: true, side: "bottom", align: "start", variant: "default", highlighted: false, disabled: false, checked: true, submenuOpen: false, ...s })

/**
 * Representative scenarios: every compared value is the same for every resolved side and align
 * (the requested placement is enumerated; Base UI resolves the actual one at runtime); inset labels
 * and items in both directions (inset is a boolean outside the enumeration); the sub-trigger's
 * background with its submenu open and not highlighted.
 */
export function menuScenarios(code: MenuCode) {
  const LTR = { dark: false, dir: "ltr" } as const
  const of = (s: Partial<MenuShape>, state: { dark: boolean; dir: "ltr" | "rtl" } = LTR) => code.elements(menuTree(code, base(s)), state as never)
  const reference = of({})
  const values: Record<string, unknown>[] = []
  for (const side of ["top", "bottom", "left", "right", "inline-start", "inline-end"])
    for (const align of ["start", "center", "end"]) {
      const m = of({ side, align })
      const differing = MENU_PROPERTIES.map(([part, property]) => `${part}|${property}`).filter((k) => json(m, k) !== json(reference, k))
      values.push({ scenario: "resolved placement", side, align, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
    }
  for (const dir of ["ltr", "rtl"] as const) {
    const m = of({ inset: true }, { dark: false, dir })
    values.push({ scenario: "inset", dir, status: "recorded", ...Object.fromEntries(["part.label", "part.item", "part.checkbox-item", "part.radio-item", "part.sub-trigger"].map((p) => [p, [json(m, `${p}|padding-inline-start`), json(m, `${p}|padding-inline-end`)]])) })
  }
  const open = of({ submenuOpen: true })
  values.push({ scenario: "submenu open, not highlighted", status: "recorded", background: json(open, "part.sub-trigger|background-color"), foreground: json(open, "part.sub-trigger|foreground-color") })
  return { coverage: "representative", values }
}

export const MENU_DEFERRED = [
  { context: "interaction", note: "Highlighting, focus movement, arrow keys, Home and End, typeahead, activation, checkbox and radio selection, submenu opening and closing, Escape and outside dismissal, and focus restoration are Base UI runtime (Step 7)." },
  { context: "positioning", note: "Side, alignment, offsets, collision avoidance, the available height and the transform origin are runtime geometry (Step 7)." },
]
export const MENU_NOTES = [
  "shadow-md, shadow-lg, the popup's minimum width (min-w-32 or min-w-36), max-h-(--available-height) and the separator's negative margins are outside the property vocabulary and not compared.",
  "The checkbox and radio indicators' icon size comes from the item's descendant svg rule (size-4): the evaluator reads svg rules for direct children only, so it is not compared; their color is.",
  "Item states apply to every item kind of the composed tree at once; no rule relates one item to another, so each item's values equal those of that item in the state alone.",
  "Enter and exit animations are declarations, not compared.",
]

export const flagOf = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) === true

// Figma: each set draws one part (or an item with its icon, shortcut, indicator or chevron).
const MENU_SET_PARTS: Record<string, readonly string[]> = {
  // Menubar's bar, trigger and standalone shortcut sets (the menus' sets of these kinds compare no property).
  "": ["part.root"],
  Trigger: ["part.trigger"],
  Shortcut: ["part.shortcut"],
  Content: ["part.popup"],
  SubContent: ["part.sub-popup"],
  Item: ["part.item", "part.item-icon", "part.shortcut"],
  CheckboxItem: ["part.checkbox-item", "part.checkbox-indicator"],
  RadioItem: ["part.radio-item", "part.radio-indicator"],
  SubTrigger: ["part.sub-trigger", "part.sub-chevron"],
  Label: ["part.label"],
  Separator: ["part.separator"],
}
const TEXT_PROPERTIES = new Set(["font-size", "foreground-color"])
const UNOBSERVED_FOREGROUND = new Set(["part.popup", "part.sub-popup", "part.checkbox-indicator", "part.radio-indicator"])
const ITEM_PARTS = new Set(["part.item", "part.checkbox-item", "part.radio-item", "part.sub-trigger", "part.label", "part.trigger"])
const setKind = (set: string) => set.replace(/^(DropdownMenu|ContextMenu|Menubar)/, "")

export const menuFigmaAdapter: FigmaParityAdapter = {
  properties: MENU_PROPERTIES,
  unsupported: { "foreground-color": "Not observed for the popups (their Items slot holds instances whose text is not the popup's own) and the indicators (direct icon instances whose vector strokes the capture does not record)." },
  labels: { noParts: "content", noStates: "default" },
  // Text properties of an item come from its label layer.
  observe: (o, part, property) => {
    if (property === "foreground-color" && UNOBSERVED_FOREGROUND.has(part)) return undefined
    const layer = o.layers.get(part)
    const sample = TEXT_PROPERTIES.has(property) && ITEM_PARTS.has(part) ? findLayer(layer, "label") : undefined
    return figmaValue(withLayer(o, part, sample), part, property, { framePadding: true, ringFromStroke: ["part.popup", "part.sub-popup"] })
  },
  applicability: (o, part) => (MENU_SET_PARTS[setKind(o.set)]?.includes(part) && (!part.endsWith("-indicator") && part !== "part.item-icon" && part !== "part.shortcut" ? true : flagOf(o.assignment, part)) ? "compare" : "skip"),
}

export const menuFigmaReport = (input: ComponentInputs) => figmaParityReport(input, menuFigmaAdapter)
