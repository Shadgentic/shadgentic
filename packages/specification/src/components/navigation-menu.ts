// Navigation Menu parity adapters: the pinned upstream navigation-menu.tsx on Base UI 1.9.0
// NavigationMenu. The root (a nav) holds the list (a ul) of items (li), each with a trigger (a
// button with a chevron) or a link; NavigationMenu also renders the single portal > positioner >
// popup > viewport into which Base UI mounts the open item's content and its links. Base UI marks
// the open trigger data-popup-open (not data-open), a disabled trigger data-disabled and
// aria-disabled (not natively disabled), and an active link data-active.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { withLayer } from "./overlay.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const NAVIGATION_MENU_SOURCE = "apps/website/src/components/ui/navigation-menu.tsx"
/** Upstream sources the Navigation Menu evidence reads besides navigation-menu.tsx (its cache key): none. */
export const NAVIGATION_MENU_SOURCES: string[] = []

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
const PADDING = ["padding-inline-start", "padding-inline-end", "padding-block"]
export const NAVIGATION_MENU_PROPERTIES: [string, string][] = [
  ...pairs("part.list", "gap"),
  ...pairs("part.trigger", "height", "radius", ...PADDING, "font-size", "font-weight", "background-color", "ring-width", "ring-color", "opacity"),
  ...pairs("part.trigger-icon", "icon-size"),
  ...pairs("part.popup", "background-color", "foreground-color", "radius", "ring-width", "ring-color"),
  ...pairs("part.content", ...PADDING),
  ...pairs("part.link", ...PADDING, "gap", "radius", "font-size", "background-color", "ring-width", "ring-color"),
  ...pairs("part.indicator", "height"),
  ...pairs("part.indicator-arrow", "background-color"),
]

/** The requested alignment and the orientation: no rule of navigation-menu.tsx reads data-align or data-orientation (exhaustive independence test). */
export const NAVIGATION_MENU_FIXED_PROPS = [
  { id: "prop.align", value: "start", reason: "No rule of navigation-menu.tsx reads the positioner's or popup's data-align, so center and end change no compared value (exhaustive independence test)." },
  { id: "prop.orientation", value: "horizontal", reason: "No rule of navigation-menu.tsx reads an orientation attribute, so vertical changes no compared value (exhaustive independence test)." },
]

/** Optional parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const NAVIGATION_MENU_FIXED_PARTS = ["part.content", "part.link", "part.indicator"].map((id) => ({
  id,
  reason: "Consumer-composed: no compared declaration of navigation-menu.tsx reads these parts' presence (the link's radius reads the content it is in, which holds it), so the part's absence changes no compared value of another part (exhaustive independence test).",
}))

export interface NavigationMenuLists {
  root: string[]
  list: string[]
  item: string[]
  trigger: string[]
  triggerIcon: string[]
  positioner: string[]
  popup: string[]
  viewport: string[]
  content: string[]
  link: string[]
  indicator: string[]
  indicatorArrow: string[]
}
/** Plus a link styled with navigationMenuTriggerStyle (cn of the link's classes and the style's), for the equality scenario. */
export type NavigationMenuCode = ComponentCode & NavigationMenuLists & { triggerStyleLink: string[] }

const attrList = (text: string, pattern: RegExp, what: string) => {
  const m = pattern.exec(text)
  if (!m) throw new Error(`${NAVIGATION_MENU_SOURCE}: no class list for ${what}.`)
  return m[1]!.split(/\s+/).filter(Boolean)
}

export async function loadNavigationMenuCode(repo: string): Promise<NavigationMenuCode> {
  const text = readFileSync(join(repo, NAVIGATION_MENU_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, NAVIGATION_MENU_SOURCE, slot)
  const { cn } = codeTools(repo)
  const merge = (...lists: string[][]) => cn(...lists.map((l) => l.join(" "))).split(/\s+/).filter(Boolean)
  const style = attrList(text, /navigationMenuTriggerStyle = cva\(\s*"([^"]+)"/, "navigationMenuTriggerStyle")
  const link = s("navigation-menu-link")
  const lists: NavigationMenuLists = {
    root: s("navigation-menu"),
    list: s("navigation-menu-list"),
    item: s("navigation-menu-item"),
    // cn(navigationMenuTriggerStyle(), "group", className)
    trigger: merge(style, ["group"]),
    triggerIcon: attrList(text, /<ChevronDownIcon\s+className="([^"]+)"/, "the trigger's chevron"),
    positioner: attrList(text, /<NavigationMenuPrimitive\.Positioner[\s\S]*?className=\{cn\(\s*"([^"]+)"/, "the positioner"),
    popup: attrList(text, /<NavigationMenuPrimitive\.Popup\s+className="([^"]+)"/, "the popup"),
    viewport: attrList(text, /<NavigationMenuPrimitive\.Viewport\s+className="([^"]+)"/, "the viewport"),
    content: s("navigation-menu-content"),
    link,
    indicator: s("navigation-menu-indicator"),
    indicatorArrow: attrList(text.slice(text.indexOf('data-slot="navigation-menu-indicator"')), /<div\s+className="([^"]+)"/, "the indicator's arrow"),
  }
  // A link given className={navigationMenuTriggerStyle()}: cn("…link classes", className).
  const triggerStyleLink = merge(link, style)
  const code = await componentCode(repo, [...Object.values(lists), triggerStyleLink], undefined, { composition: true })
  return { ...code, ...lists, triggerStyleLink }
}

export interface NavigationMenuShape {
  /** The item has a trigger (an item may hold only a link; another item's content can still be open). */
  trigger: boolean
  /** The item is open: its trigger data-popup-open, the popup and its content mounted. */
  open: boolean
  hover: boolean
  triggerFocus: boolean
  linkFocus: boolean
  triggerDisabled: boolean
  linkActive: boolean
  /** Fixed in the enumeration (start, horizontal); the independence test renders the others. */
  align?: string
  orientation?: string
}

/**
 * body > [nav root > ul list > li item > (trigger > chevron, indicator > arrow), portal > positioner >
 * popup > viewport > content > link]: the portal holds the open item's content (Base UI mounts the
 * popup only while an item is open).
 */
export function navigationMenuTree(code: NavigationMenuCode, s: NavigationMenuShape): ElementSpec {
  const open: Record<string, string> = s.open ? { "data-open": "" } : {}
  const orientation: Record<string, string> = s.orientation && s.orientation !== "horizontal" ? { "data-orientation": s.orientation, "aria-orientation": s.orientation } : {}
  const trigger: ElementSpec = {
    part: "part.trigger", tag: "button", classes: code.trigger,
    attrs: { type: "button", "data-slot": "navigation-menu-trigger", "aria-expanded": String(s.open), "aria-disabled": String(s.triggerDisabled), ...(s.open ? { "data-popup-open": "", "data-pressed": "" } : {}), ...(s.triggerDisabled ? { "data-disabled": "" } : {}) },
    ...(s.triggerFocus ? { focused: true } : {}),
    children: [{ part: "part.trigger-icon", tag: "svg", classes: code.triggerIcon, attrs: { "aria-hidden": "true" } }],
  }
  const indicator: ElementSpec = { part: "part.indicator", tag: "span", classes: code.indicator, attrs: { "data-slot": "navigation-menu-indicator", "aria-hidden": "true", ...(s.open ? { "data-popup-open": "" } : {}) }, children: [{ part: "part.indicator-arrow", tag: "div", classes: code.indicatorArrow }] }
  const root: ElementSpec = {
    part: "part.root", tag: "nav", classes: code.root, attrs: { "data-slot": "navigation-menu", ...open, ...orientation },
    children: [{ part: "part.list", tag: "ul", classes: code.list, attrs: { "data-slot": "navigation-menu-list", ...open, ...orientation }, children: [{ part: "part.item", tag: "li", classes: code.item, attrs: { "data-slot": "navigation-menu-item" }, children: s.trigger ? [trigger, indicator] : [indicator] }] }],
  }
  if (!s.open) return { tag: "body", classes: [], children: [root] }
  const placement = { "data-side": "bottom", "data-align": s.align ?? "start" }
  const link: ElementSpec = { part: "part.link", tag: "a", classes: code.link, attrs: { "data-slot": "navigation-menu-link", href: "#", ...(s.linkActive ? { "data-active": "", "aria-current": "page" } : {}) }, ...(s.linkFocus ? { focused: true } : {}) }
  const content: ElementSpec = { part: "part.content", tag: "div", classes: code.content, attrs: { "data-slot": "navigation-menu-content", "data-open": "" }, children: [link] }
  const portal: ElementSpec = {
    tag: "div", classes: [], attrs: { "data-base-ui-portal": "" },
    children: [{ part: "part.positioner", tag: "div", classes: code.positioner, attrs: { "data-open": "", ...placement }, children: [{ part: "part.popup", tag: "nav", classes: code.popup, attrs: { "data-open": "", ...placement }, children: [{ part: "part.viewport", tag: "div", classes: code.viewport, children: [content] }] }] }],
  }
  return { tag: "body", classes: [], children: [root, portal] }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const navigationMenuShapeOf = (a: CanonicalAssignment): NavigationMenuShape => ({
  trigger: flag(a, "part:part.trigger"),
  open: flag(a, "state:state.open"),
  hover: flag(a, "state:state.hover"),
  triggerFocus: flag(a, "state:state.trigger-focus-visible"),
  linkFocus: flag(a, "state:state.link-focus-visible"),
  triggerDisabled: flag(a, "prop:prop.trigger-disabled"),
  linkActive: flag(a, "prop:prop.link-active"),
})

/** The popup and its content are mounted only while an item is open; the trigger and its chevron only while the item has one. */
const POPUP_PARTS = new Set(["part.positioner", "part.popup", "part.viewport", "part.content", "part.link"])
const applies = (a: CanonicalAssignment, part: string) => (POPUP_PARTS.has(part) ? flag(a, "state:state.open") : part === "part.trigger" || part === "part.trigger-icon" ? flag(a, "part:part.trigger") : true)

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const TRIGGER_STYLE = ["height", "radius", ...PADDING, "gap", "font-size", "font-weight", "background-color", "ring-width", "ring-color"]

/**
 * Representative scenarios: a link styled with navigationMenuTriggerStyle (placed in the list, as a
 * top-level link) against the closed trigger, at rest, hovered, focused and active, in both color
 * modes.
 */
export function navigationMenuScenarios(code: NavigationMenuCode) {
  const values: Record<string, unknown>[] = []
  const base: NavigationMenuShape = { trigger: true, open: false, hover: false, triggerFocus: false, linkFocus: false, triggerDisabled: false, linkActive: false }
  const cases: [string, Partial<NavigationMenuShape>, Record<string, string>][] = [["rest", {}, {}], ["hover", { hover: true }, {}], ["focus", { triggerFocus: true }, {}], ["active link", {}, { "data-active": "", "aria-current": "page" }]]
  for (const dark of [false, true]) {
    for (const [name, shape, linkAttrs] of cases) {
      const state = { dark, dir: "ltr", hover: !!shape.hover } as never
      const tree = navigationMenuTree(code, { ...base, ...shape })
      const triggerValues = code.elements(tree, state)
      const item = tree.children![0]!.children![0]!.children![0]!
      const styled: ElementSpec = { part: "part.trigger", tag: "a", classes: code.triggerStyleLink, attrs: { "data-slot": "navigation-menu-link", href: "#", ...linkAttrs }, ...(shape.triggerFocus ? { focused: true } : {}) }
      const linkTree: ElementSpec = { ...tree, children: [{ ...tree.children![0]!, children: [{ ...tree.children![0]!.children![0]!, children: [{ ...item, children: [styled] }] }] }] }
      const linkValues = code.elements(linkTree, state)
      const differing = TRIGGER_STYLE.filter((q) => json(linkValues, `part.trigger|${q}`) !== json(triggerValues, `part.trigger|${q}`))
      values.push({ scenario: `link with navigationMenuTriggerStyle against the trigger: ${name}`, dark, status: differing.length ? "differs" : "same", ...(differing.length ? { differing: Object.fromEntries(differing.map((q) => [q, { link: json(linkValues, `part.trigger|${q}`), trigger: json(triggerValues, `part.trigger|${q}`) }])) } : {}) })
    }
  }
  return { coverage: "representative", values }
}

export function navigationMenuCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: NavigationMenuCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: NAVIGATION_MENU_PROPERTIES, labels: { noParts: "bar", noStates: "closed" }, classes: () => [], tree: (a) => navigationMenuTree(code, navigationMenuShapeOf(a)), applies, expectedFlags: ["dark", "disabled", "focusVisible", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream navigation-menu.tsx, classes merged as cn merges them) of the navigation root and list, an item with its trigger and chevron and an indicator with its arrow, and, while the item is open, the positioner, popup and viewport NavigationMenu renders with the item's content and a link, as a composed tree that keeps the portal boundary, over every combination of open, hover, trigger focus, link focus, trigger disabled and link active, in both color modes and directions, at the canonical configuration. Opening on hover or press, moving between items, the content's transitions and positioning are Base UI runtime. Not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "Base UI 1.9.0 NavigationMenu attributes as rendered on the server (the open trigger data-popup-open and data-pressed; a disabled trigger data-disabled and aria-disabled, without the native disabled attribute; an active link data-active; the root and list data-open while an item is open); the popup's attributes (data-open, data-side bottom, data-align) as Base UI documents them, since it is mounted after hydration.",
      "Hover is document-wide in the evaluator; the trigger and the link each hold their own focus (a link focused with the keyboard matches :focus and :focus-visible).",
      "One item with a trigger and one link in its content in the enumeration; further items and links are independent siblings (representative scenario for a top-level link styled as a trigger).",
    ],
    deferred: [
      { context: "interaction", note: "Opening on hover (delay, closeDelay) and on press, closing on Escape, focus moving between triggers and into the content, arrow-key navigation, Tab order, the link's closeOnClick and navigation are Base UI runtime (Step 7)." },
      { context: "motion", note: "The content's activation-direction transitions, the popup's size transition and the positioner's movement are runtime and partly ineffective (DSC-130); reduced motion is unverified (Step 7)." },
    ],
    notes: [
      "The trigger's data-open rules never apply: Base UI marks the open trigger data-popup-open (DSC-130).",
      "The content's group-data-[viewport=false] and data-[motion=…] rules and the indicator's data-[state=…] rules key on Radix attributes Base UI 1.9.0 does not render; the positioner's before: rules declare neither position nor height (DSC-130).",
      "NavigationMenuIndicator renders Base UI's NavigationMenu.Icon, the trigger's open-state icon, not a positional indicator (DSC-131).",
      "A disabled trigger is not dimmed: disabled:opacity-50 reads the native disabled attribute, which Base UI does not set (DSC-132).",
      "Inside the content, links keep no focus ring: the content's **:data-[slot=navigation-menu-link]:focus:ring-0 outranks the link's focus-visible ring; focus changes only the background (DSC-133).",
      "The popup's shadow, width and height variables, the viewport's overflow and the positioner's stacking are outside the property vocabulary and not compared.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.trigger-icon", "part.indicator-arrow"] },
    representative: navigationMenuScenarios(code),
    fixedParts: NAVIGATION_MENU_FIXED_PARTS,
    fixedProps: NAVIGATION_MENU_FIXED_PROPS,
  }, options)
}

// Figma: the parts each component draws. NavigationMenu's Popup slot holds a NavigationMenuContent
// instance drawing the popup surface (fill, ring, radius) and the content's padding together.
const SET_PARTS: Record<string, readonly string[]> = {
  NavigationMenu: ["part.popup", "part.content"],
  NavigationMenuList: ["part.list"],
  NavigationMenuTrigger: ["part.trigger", "part.trigger-icon"],
  NavigationMenuIndicator: ["part.indicator", "part.indicator-arrow"],
  NavigationMenuContent: ["part.popup", "part.content"],
  NavigationMenuLink: ["part.link"],
}
type Layer = Record<string, any>
/**
 * The layer the popup and the content are read from: the first instance in NavigationMenu's Popup
 * slot (the capture's `icon`), or NavigationMenuContent's own root, which draws both.
 */
const surface = (o: { set: string; layers: ReadonlyMap<string, Layer> }, part: string): Layer | undefined => {
  if (part !== "part.popup" && part !== "part.content") return undefined
  return o.set === "NavigationMenuContent" ? o.layers.get("part.popup") : o.layers.get("part.popup")?.icon
}
/** The text layer a trigger's or link's typography is read from (its label, or a composed link's title). */
const label = (o: { layers: ReadonlyMap<string, Layer> }, part: string): Layer | undefined =>
  part === "part.trigger" || part === "part.link" ? (o.layers.get(part)?.children as Layer[] | undefined)?.find((c) => c.name === "label" || c.name === "title") : undefined

export const navigationMenuFigmaAdapter: FigmaParityAdapter = {
  properties: NAVIGATION_MENU_PROPERTIES,
  unsupported: {
    "foreground-color": "Not observed for the popup: its slot holds an instance whose text is not its own.",
  },
  labels: { noParts: "bar", noStates: "closed" },
  observe: (o, part, property) => {
    if (part === "part.popup" && property === "foreground-color") return undefined
    const sample = surface(o, part) ?? (property === "font-size" || property === "font-weight" ? label(o, part) : undefined)
    // The popup's ring is drawn as a 1 px stroke, as for the menus.
    return figmaValue(withLayer(o, part, sample), part, property, { framePadding: true, ringFromStroke: ["part.popup"] })
  },
  // A trigger-style link is a top-level link styled with navigationMenuTriggerStyle, compared with the trigger in code (representative scenario), not with a content link.
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) && !(o.set === "NavigationMenuLink" && o.variant.props?.style === "trigger") ? "compare" : "skip"),
}

export const navigationMenuFigmaReport = (input: ComponentInputs) => figmaParityReport(input, navigationMenuFigmaAdapter)
