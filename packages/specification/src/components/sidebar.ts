// Sidebar parity adapters: the pinned upstream sidebar.tsx (the provider's wrapper with the width
// custom properties, the desktop root as a `group peer` with its gap, fixed container and inner panel,
// the static column of collapsible="none", sidebarMenuButtonVariants on the menu buttons and one class
// list per other part) composing Button (the trigger), Input, Separator and Skeleton, and the read-only
// Figma Sidebar sets. The root's configuration (data-state, data-collapsible, data-variant, data-side)
// reaches the parts through unnamed group and peer selectors and the menu item's and menu button's
// named groups and peers (the relations reading, ADR S6-93). The desktop rendering at or above the md
// breakpoint is the static scope; the mobile Sheet is a representative scenario.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { INPUT_SOURCE } from "./input.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { SEPARATOR_SOURCE } from "./separator.ts"
import { SHEET_SOURCE } from "./sheet.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, staticClasses, type ComponentInputs } from "./shared.ts"
import { SKELETON_SOURCE } from "./skeleton.ts"
import { MD } from "./text-control.ts"
import { TOOLTIP_SOURCE } from "./tooltip.ts"

export const SIDEBAR_SOURCE = "apps/website/src/components/ui/sidebar.tsx"
export const USE_MOBILE_SOURCE = "apps/website/src/hooks/use-mobile.ts"
/**
 * Upstream sources the Sidebar evidence reads besides sidebar.tsx (its cache key): the components it
 * renders (Button, Input, Separator, Skeleton, Sheet on mobile, Tooltip on a collapsed menu button)
 * and the use-mobile hook that selects the mobile rendering.
 */
export const SIDEBAR_SOURCES = [BUTTON_SOURCE, INPUT_SOURCE, SEPARATOR_SOURCE, SKELETON_SOURCE, SHEET_SOURCE, TOOLTIP_SOURCE, USE_MOBILE_SOURCE]
/** The declared viewport: at and above md (the desktop rendering), so sm (the rail's sm:flex) too. */
export const SIDEBAR_MEDIA = ["media (width >= 40rem)", MD]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
const INLINE = ["padding-inline-start", "padding-inline-end"]
const PADDING = [...INLINE, "padding-block"]
export const SIDEBAR_PROPERTIES: [string, string][] = [
  ...pairs("part.wrapper", "background-color"),
  ...pairs("part.root", "background-color", "foreground-color", "width"),
  ...pairs("part.gap", "width"),
  ...pairs("part.container", "width", ...PADDING),
  ...pairs("part.inner", "background-color", "radius", "ring-width", "ring-color"),
  ...pairs("part.header", "gap", ...PADDING),
  ...pairs("part.input", "height", "background-color"),
  ...pairs("part.content", "gap"),
  ...pairs("part.group", ...PADDING),
  ...pairs("part.group-label", "height", ...INLINE, "radius", "font-size", "font-weight", "foreground-color", "opacity"),
  ...pairs("part.group-action", "width", "radius", "foreground-color", "background-color"),
  ...pairs("part.group-content", "font-size"),
  ...pairs("part.menu", "gap"),
  ...pairs("part.menu-button", "height", "width", ...PADDING, "radius", "gap", "font-size", "font-weight", "background-color", "foreground-color", "ring-width", "ring-color", "opacity"),
  ...pairs("part.menu-button-icon", "icon-size"),
  ...pairs("part.menu-action", "width", "radius", "foreground-color", "background-color"),
  ...pairs("part.menu-badge", "height", ...INLINE, "radius", "font-size", "font-weight", "foreground-color"),
  ...pairs("part.menu-skeleton", "height", "gap", "radius", ...INLINE),
  ...pairs("part.menu-sub", "gap", ...PADDING, "border-color"),
  ...pairs("part.menu-sub-button", "height", ...INLINE, "radius", "gap", "font-size", "foreground-color", "background-color"),
  ...pairs("part.separator", "background-color"),
  ...pairs("part.footer", "gap", ...PADDING),
  ...pairs("part.rail", "width", "background-color"),
  ...pairs("part.inset", "background-color", "radius"),
]

/** Parts whose removal takes these with them (descendants in the tree): the independence test excludes them. */
export const SIDEBAR_DESCENDANTS: Record<string, string[]> = {
  "part.header": ["part.input"],
  "part.inset": ["part.trigger"],
  "part.menu-sub": ["part.menu-sub-item", "part.menu-sub-button"],
  "part.menu-sub-item": ["part.menu-sub-button"],
}
const CONSUMER = "Consumer-composed: no compared declaration of sidebar.tsx or the components it renders reads this part's presence, so its absence changes no compared value of another part (exhaustive independence test; its descendants leave with it)."
/** Parts held present in the enumeration (ADR S6-81): every consumer-composed part but the menu action, whose presence the menu button reads (group-has-data-[sidebar=menu-action]/menu-item:pr-8). */
export const SIDEBAR_FIXED_PARTS = ["part.header", "part.input", "part.group-label", "part.group-action", "part.menu-button-icon", "part.menu-badge", "part.menu-skeleton", "part.menu-sub", "part.menu-sub-item", "part.menu-sub-button", "part.separator", "part.footer", "part.rail", "part.inset", "part.trigger"].map((id) => ({ id, reason: CONSUMER }))
/** Enum props held at one value (ADR S6-81); a scenario covers the other value and an exhaustive independence test bounds its effect. */
export const SIDEBAR_FIXED_PROPS = [
  { id: "prop.menu-button-variant", value: "default", reason: "The outline variant changes only the menu button's own background and its 1 px shadow in every sidebar configuration and state (exhaustive independence test); the evaluator reads that box-shadow as a ring color at rest (a reading of the shadow, no ring is drawn), the only other value it changes; a representative scenario compares the background." },
  { id: "prop.sub-button-size", value: "md", reason: "The sm size changes only the submenu button's own font size (data-[size=sm]:text-xs) in every sidebar configuration and state (exhaustive independence test); a representative scenario compares it." },
]

const split = (s: string) => s.split(/\s+/).filter(Boolean)
/** The variant names a ternary compares with (variant === "floating" || variant === "inset"), which are not classes. */
const VARIANT_NAMES = new Set(["floating", "inset"])

interface Lists {
  wrapper: string[]; none: string[]; root: string[]; inner: string[]; rail: string[]; inset: string[]; input: string[]; header: string[]; footer: string[]; separator: string[]; content: string[]
  group: string[]; label: string[]; groupAction: string[]; groupContent: string[]; menu: string[]; item: string[]; badge: string[]; skeleton: string[]; skeletonIcon: string[]; skeletonText: string[]
  sub: string[]; subItem: string[]; subButton: string[]; trigger: string[]; mobile: string[]
}
export type SidebarCode = ComponentCode & Lists & {
  /** The gap and the container: the floating and inset variants take the ternary's first list. */
  gap: (floating: boolean) => string[]
  container: (floating: boolean) => string[]
  menuButton: (variant: string, size: string) => string[]
  /** The menu action with or without showOnHover. */
  action: (showOnHover: boolean) => string[]
  button: (variant: string, size: string) => string[]
  /** Standalone class lists of the composed components (the equality scenarios). */
  alone: { input: string[]; separator: string[]; skeleton: string[] }
}

export async function loadSidebarCode(repo: string): Promise<SidebarCode> {
  const text = readFileSync(join(repo, SIDEBAR_SOURCE), "utf8")
  const call = (at: number) => {
    if (at < 0) throw new Error(`${SIDEBAR_SOURCE}: a class list cannot be read statically.`)
    let depth = 0
    let end = at + 2
    for (; end < text.length; end++) {
      if (text[end] === "(") depth++
      else if (text[end] === ")" && --depth === 0) break
    }
    return [...text.slice(at, end).matchAll(/"([^"]+)"/g)].map((m) => m[1]!).filter((s) => !VARIANT_NAMES.has(s))
  }
  // The first cn(…) of a function (useRender parts carry their slot in state, not in data-slot).
  const fn = (name: string) => call(text.indexOf("cn(", text.indexOf(`function ${name}(`)))
  const first = (name: string) => split(fn(name)[0]!)
  const literal = (re: RegExp) => {
    const m = re.exec(text)
    if (!m) throw new Error(`${SIDEBAR_SOURCE}: ${re} not found.`)
    return split(m[1]!)
  }
  const gap = call(text.indexOf("cn(", text.indexOf('data-slot="sidebar-gap"')))
  const container = call(text.indexOf("cn(", text.indexOf('data-slot="sidebar-container"')))
  if (gap.length !== 5 || container.length !== 3) throw new Error(`${SIDEBAR_SOURCE}: unexpected gap or container class lists.`)
  const { cn } = codeTools(repo)
  const merge = (...lists: string[][]) => split(cn(...lists.map((l) => l.join(" "))))
  const file = (f: string) => staticClasses(readFileSync(join(repo, f), "utf8"), f)
  const alone = { input: file(INPUT_SOURCE), separator: file(SEPARATOR_SOURCE), skeleton: file(SKELETON_SOURCE) }
  const menuButton = cvaOf(repo, SIDEBAR_SOURCE, "sidebarMenuButtonVariants")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const action = fn("SidebarMenuAction")
  const sheet = slotLiterals(readFileSync(join(repo, SHEET_SOURCE), "utf8"), SHEET_SOURCE, "sheet-content")
  const lists: Lists = {
    wrapper: first("SidebarProvider"),
    none: first("Sidebar"),
    root: literal(/className="(group peer [^"]+)"/),
    inner: literal(/data-slot="sidebar-inner"\s+className="([^"]+)"/),
    rail: fn("SidebarRail").flatMap(split),
    inset: first("SidebarInset"),
    // Each renders the composed component with its classes merged by cn (className={cn("…", className)}).
    input: merge(alone.input, first("SidebarInput")),
    header: first("SidebarHeader"),
    footer: first("SidebarFooter"),
    separator: merge(alone.separator, first("SidebarSeparator")),
    content: first("SidebarContent"),
    group: first("SidebarGroup"),
    label: first("SidebarGroupLabel"),
    groupAction: first("SidebarGroupAction"),
    groupContent: first("SidebarGroupContent"),
    menu: first("SidebarMenu"),
    item: first("SidebarMenuItem"),
    badge: first("SidebarMenuBadge"),
    skeleton: first("SidebarMenuSkeleton"),
    skeletonIcon: merge(alone.skeleton, literal(/<Skeleton\s+className="([^"]+)"\s+data-sidebar="menu-skeleton-icon"/)),
    skeletonText: merge(alone.skeleton, literal(/<Skeleton\s+className="([^"]+)"\s+data-sidebar="menu-skeleton-text"/)),
    sub: first("SidebarMenuSub"),
    subItem: first("SidebarMenuSubItem"),
    subButton: first("SidebarMenuSubButton"),
    // SidebarTrigger renders <Button variant="ghost" size="icon-sm" className={cn(className)} />.
    trigger: button.build({ variant: "ghost", size: "icon-sm" }),
    // On mobile the root is SheetContent with Sidebar's className merged over the sheet's.
    mobile: merge(sheet, literal(/data-mobile="true"\s+className="([^"]+)"/)),
  }
  const gapOf = (floating: boolean) => split([gap[0], gap[1], gap[2], floating ? gap[3] : gap[4]].join(" "))
  const containerOf = (floating: boolean) => split([container[0], floating ? container[1] : container[2]].join(" "))
  const actionOf = (showOnHover: boolean) => split(action.slice(0, showOnHover ? 2 : 1).join(" "))
  const menuButtons = ["default", "outline"].flatMap((variant) => ["default", "sm", "lg"].map((size) => menuButton.build({ variant, size })))
  const code = await componentCode(repo, [...Object.values(lists), gapOf(true), gapOf(false), containerOf(true), containerOf(false), actionOf(true), ...menuButtons, ...Object.values(alone)], undefined, { media: SIDEBAR_MEDIA, composition: true, relations: true })
  return { ...code, ...lists, gap: gapOf, container: containerOf, menuButton: (variant, size) => menuButton.build({ variant, size }), action: actionOf, button: (variant, size) => button.build({ variant, size }), alone }
}

export interface SidebarShape {
  side: string
  variant: string
  collapsible: string
  collapsed: boolean
  size: string
  active: boolean
  focus: boolean
  disabled: boolean
  action: boolean
  /** The fixed props (default, md) and the representative options. */
  menuButtonVariant?: string
  subButtonSize?: string
  subActive?: boolean
  showOnHover?: boolean
  /** Fixed parts, present in the enumeration; the independence test removes each (by part id). */
  absent?: ReadonlySet<string>
}

const svg = (part?: string): ElementSpec => ({ ...(part ? { part } : {}), tag: "svg", classes: [] })
const attrs = (slot: string, sidebar = slot) => ({ "data-slot": `sidebar-${slot}`, "data-sidebar": sidebar })

/** The sidebar's body: header (input), content > group (label, action, content > menu > items), separator, footer, rail. */
function body(code: SidebarCode, s: SidebarShape): ElementSpec[] {
  const has = (p: string) => !s.absent?.has(p)
  const el = (p: string, spec: ElementSpec): ElementSpec[] => (has(p) ? [spec] : [])
  const subButton = { "data-size": s.subButtonSize ?? "md", ...(s.subActive ? { "data-active": "" } : {}) }
  const item: ElementSpec = {
    part: "part.menu-item", tag: "li", classes: code.item, attrs: attrs("menu-item"),
    children: [
      {
        part: "part.menu-button", tag: "button", classes: code.menuButton(s.menuButtonVariant ?? "default", s.size),
        attrs: { ...attrs("menu-button"), "data-size": s.size, ...(s.active ? { "data-active": "" } : {}), ...(s.disabled ? { disabled: "" } : {}) }, ...(s.focus ? { focused: true } : {}),
        children: [...el("part.menu-button-icon", svg("part.menu-button-icon")), { tag: "span", classes: [] }],
      },
      ...(s.action ? [{ part: "part.menu-action", tag: "button", classes: code.action(s.showOnHover ?? false), attrs: attrs("menu-action"), children: [svg()] }] : []),
      ...el("part.menu-badge", { part: "part.menu-badge", tag: "div", classes: code.badge, attrs: attrs("menu-badge") }),
      ...el("part.menu-sub", {
        part: "part.menu-sub", tag: "ul", classes: code.sub, attrs: attrs("menu-sub"),
        children: el("part.menu-sub-item", {
          part: "part.menu-sub-item", tag: "li", classes: code.subItem, attrs: attrs("menu-sub-item"),
          children: el("part.menu-sub-button", { part: "part.menu-sub-button", tag: "a", classes: code.subButton, attrs: { ...attrs("menu-sub-button"), ...subButton }, children: [svg(), { tag: "span", classes: [] }] }),
        }),
      }),
    ],
  }
  const skeleton = el("part.menu-skeleton", {
    tag: "li", classes: code.item, attrs: attrs("menu-item"),
    children: [{
      part: "part.menu-skeleton", tag: "div", classes: code.skeleton, attrs: attrs("menu-skeleton"),
      children: [
        { tag: "div", classes: code.skeletonIcon, attrs: { "data-slot": "skeleton", "data-sidebar": "menu-skeleton-icon" } },
        { tag: "div", classes: code.skeletonText, attrs: { "data-slot": "skeleton", "data-sidebar": "menu-skeleton-text" }, style: { "--skeleton-width": "70%" } },
      ],
    }],
  })
  return [
    ...el("part.header", { part: "part.header", tag: "div", classes: code.header, attrs: attrs("header"), children: el("part.input", { part: "part.input", tag: "input", classes: code.input, attrs: attrs("input") }) }),
    {
      part: "part.content", tag: "div", classes: code.content, attrs: attrs("content"),
      children: [{
        part: "part.group", tag: "div", classes: code.group, attrs: attrs("group"),
        children: [
          ...el("part.group-label", { part: "part.group-label", tag: "div", classes: code.label, attrs: attrs("group-label") }),
          ...el("part.group-action", { part: "part.group-action", tag: "button", classes: code.groupAction, attrs: attrs("group-action"), children: [svg()] }),
          { part: "part.group-content", tag: "div", classes: code.groupContent, attrs: attrs("group-content"), children: [{ part: "part.menu", tag: "ul", classes: code.menu, attrs: attrs("menu"), children: [item, ...skeleton] }] },
        ],
      }],
    },
    ...el("part.separator", { part: "part.separator", tag: "div", classes: code.separator, attrs: { ...attrs("separator"), "data-orientation": "horizontal", role: "separator" } }),
    ...el("part.footer", { part: "part.footer", tag: "div", classes: code.footer, attrs: attrs("footer") }),
    ...el("part.rail", { part: "part.rail", tag: "button", classes: code.rail, attrs: { ...attrs("rail"), "aria-label": "Toggle Sidebar", tabindex: "-1" } }),
  ]
}

/**
 * sidebar-wrapper (--sidebar-width, --sidebar-width-icon) > (sidebar (group peer: data-state,
 * data-collapsible, data-variant, data-side) > (gap, container > inner > body), inset > header >
 * trigger). With collapsible="none" the root is the static column holding the body.
 */
export function sidebarTree(code: SidebarCode, s: SidebarShape): ElementSpec {
  const floating = s.variant !== "sidebar"
  const root: ElementSpec = s.collapsible === "none"
    ? { part: "part.root", tag: "div", classes: code.none, attrs: { "data-slot": "sidebar" }, children: body(code, s) }
    : {
        part: "part.root", tag: "div", classes: code.root,
        attrs: { "data-slot": "sidebar", "data-state": s.collapsed ? "collapsed" : "expanded", "data-collapsible": s.collapsed ? s.collapsible : "", "data-variant": s.variant, "data-side": s.side },
        children: [
          { part: "part.gap", tag: "div", classes: code.gap(floating), attrs: { "data-slot": "sidebar-gap" } },
          { part: "part.container", tag: "div", classes: code.container(floating), attrs: { "data-slot": "sidebar-container", "data-side": s.side }, children: [{ part: "part.inner", tag: "div", classes: code.inner, attrs: attrs("inner", "sidebar"), children: body(code, s) }] },
        ],
      }
  const inset: ElementSpec[] = s.absent?.has("part.inset") ? [] : [{
    part: "part.inset", tag: "main", classes: code.inset, attrs: { "data-slot": "sidebar-inset" },
    children: [{ tag: "header", classes: [], children: s.absent?.has("part.trigger") ? [] : [{ part: "part.trigger", tag: "button", classes: code.trigger, attrs: attrs("trigger"), children: [svg(), { tag: "span", classes: ["sr-only"] }] }] }],
  }]
  return { part: "part.wrapper", tag: "div", classes: code.wrapper, attrs: { "data-slot": "sidebar-wrapper" }, style: { "--sidebar-width": "var(--component-sidebar-width)", "--sidebar-width-icon": "var(--component-sidebar-width-icon)" }, children: [root, ...inset] }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const sidebarShapeOf = (a: CanonicalAssignment): SidebarShape => ({
  side: a.props.get("prop.side")!,
  variant: a.props.get("prop.variant")!,
  collapsible: a.props.get("prop.collapsible")!,
  collapsed: flag(a, "state:state.collapsed"),
  size: a.props.get("prop.menu-button-size")!,
  active: flag(a, "state:state.active"),
  focus: flag(a, "state:state.focus-visible"),
  disabled: a.variables.get("prop:prop.disabled") === true,
  action: flag(a, "part:part.menu-action"),
  subActive: flag(a, "state:state.sub-active"),
})

const iconCollapsed = (a: CanonicalAssignment) => flag(a, "state:state.collapsed") && a.props.get("prop.collapsible") === "icon"
const DESKTOP = new Set(["part.gap", "part.container", "part.inner"])
/**
 * - the gap, container and inner panel exist only when collapsible is not none;
 * - the icon width of a floating or inset sidebar (3rem plus 1rem, and 2 px more for the container)
 *   has no token: not compared (reported in the notes);
 * - the menu button's width is compared only in icon mode (otherwise 100 %, no token);
 * - the menu button's paddings in icon mode are not compared: the evaluator does not let an important
 *   padding shorthand (p-2!, p-0!) override the sides set by other rules (a recorded evaluator
 *   limitation; DSC-172);
 * - the badge's active color (peer-data-active/menu-button:) is compared since DSC-156 option A.
 */
const applies = (a: CanonicalAssignment, part: string, property?: string) =>
  a.variables.get(`part:${part}`) !== false &&
  (!DESKTOP.has(part) || a.props.get("prop.collapsible") !== "none") &&
  (!((part === "part.gap" || part === "part.container") && property === "width") || !(iconCollapsed(a) && a.props.get("prop.variant") !== "sidebar")) &&
  (part !== "part.menu-button" || property !== "width" || iconCollapsed(a)) &&
  (part !== "part.menu-button" || !property?.startsWith("padding-") || !iconCollapsed(a))

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
export const SIDEBAR_BASE: SidebarShape = { side: "left", variant: "sidebar", collapsible: "offcanvas", collapsed: false, size: "default", active: false, focus: false, disabled: false, action: true }
const state = (dark: boolean, hover = false, extra: Partial<CodeState> = {}) => ({ dark, dir: "ltr", hover, focusVisible: false, ...extra }) as CodeState
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"]

/**
 * Representative:
 * - the trigger equals a standalone Button (ghost, icon-sm), at rest and hovered, in both color modes;
 * - the input equals a standalone Input apart from the background (bg-background) and shadow;
 * - the separator equals a standalone Separator apart from its color (bg-sidebar-border);
 * - the skeleton's placeholders equal standalone Skeletons apart from their sizes;
 * - the outline menu button (a fixed prop): the background color, hovered and at rest;
 * - the submenu button's sm size (a fixed prop);
 * - a show-on-hover action: hidden at rest (md:opacity-0), shown while its item is hovered or holds focus;
 * - the mobile Sheet: the sheet content takes the sidebar's surface and no padding, its own side width
 *   (75 %) outranks the 18rem --sidebar-width, and the menu's values equal the desktop expanded sidebar's;
 * - several groups, items and nesting levels: every copy's values equal the first.
 */
export function sidebarScenarios(code: SidebarCode) {
  const values: Record<string, unknown>[] = []
  const status = (differing: string[]) => (differing.length ? { status: "differs", differing } : { status: "same" })
  const tree = (s: Partial<SidebarShape> = {}) => sidebarTree(code, { ...SIDEBAR_BASE, ...s })
  const host = (children: ElementSpec[]): ElementSpec => ({ tag: "div", classes: code.wrapper, attrs: { "data-slot": "sidebar-wrapper" }, style: { "--sidebar-width": "var(--component-sidebar-width)", "--sidebar-width-icon": "var(--component-sidebar-width-icon)" }, children: [{ tag: "div", classes: code.none, attrs: { "data-slot": "sidebar" }, children }] })
  for (const dark of [false, true]) {
    for (const hover of [false, true]) {
      const m = code.elements(tree(), state(dark, hover))
      const alone = code.elements({ tag: "div", classes: [], children: [{ part: "part.x", tag: "button", classes: code.button("ghost", "icon-sm"), attrs: { "data-slot": "button" }, children: [svg(), { tag: "span", classes: ["sr-only"] }] }] }, state(dark, hover))
      values.push({ scenario: `trigger equals Button (ghost, icon-sm)${hover ? ", hovered" : ""}`, dark, ...status(BUTTON_PROPERTIES.filter((p) => json(m, `part.trigger|${p}`) !== json(alone, `part.x|${p}`))) })
    }
    const m = code.elements(tree(), state(dark))
    const input = code.elements(host([{ part: "part.x", tag: "input", classes: code.alone.input, attrs: { "data-slot": "input" } }]), state(dark))
    values.push({ scenario: "input equals Input apart from its background", dark, ...status(BUTTON_PROPERTIES.filter((p) => p !== "background-color" && json(m, `part.input|${p}`) !== json(input, `part.x|${p}`))) })
    const separator = code.elements(host([{ part: "part.x", tag: "div", classes: code.alone.separator, attrs: { "data-slot": "separator", "data-orientation": "horizontal", role: "separator" } }]), state(dark))
    values.push({ scenario: "separator equals Separator apart from its color", dark, ...status(["height", "width", "border-width"].filter((p) => json(m, `part.separator|${p}`) !== json(separator, `part.x|${p}`))) })
  }
  // The skeleton placeholders: the sidebar's merge keeps Skeleton's background and animation.
  for (const dark of [false, true]) {
    const icon = code.elements(host([{ part: "part.a", tag: "div", classes: code.skeletonIcon }, { part: "part.b", tag: "div", classes: code.alone.skeleton }]), state(dark))
    values.push({ scenario: "skeleton placeholders keep Skeleton's surface", dark, ...status(["background-color", "animation-name"].filter((p) => json(icon, `part.a|${p}`) !== json(icon, `part.b|${p}`))) })
  }
  for (const dark of [false, true]) {
    for (const hover of [false, true]) {
      const outline = code.elements(tree({ menuButtonVariant: "outline" }), state(dark, hover))
      values.push({ scenario: `outline menu button${hover ? ", hovered" : ""}`, dark, backgroundColor: outline.get("part.menu-button|background-color")?.value ?? null })
    }
    const sm = code.elements(tree({ subButtonSize: "sm" }), state(dark))
    values.push({ scenario: "submenu button, sm", dark, fontSize: sm.get("part.menu-sub-button|font-size")?.value ?? null })
  }
  // showOnHover: the item's hover (document-wide) and focus within it (the focused menu button).
  for (const [label, extra, focus] of [["at rest", false, false], ["item hovered", true, false], ["focus within the item", false, true]] as const) {
    const m = code.elements(tree({ showOnHover: true, focus }), state(false, extra, { focusVisible: focus }))
    values.push({ scenario: `show-on-hover action, ${label}`, opacity: m.get("part.menu-action|opacity")?.value ?? null })
  }
  // The mobile Sheet: SheetContent (data-mobile) with --sidebar-width 18rem, holding the body in a column.
  for (const dark of [false, true]) {
    const mobile = code.elements({ part: "part.root", tag: "div", classes: code.mobile, attrs: { "data-slot": "sidebar", "data-sidebar": "sidebar", "data-mobile": "true", "data-side": "left" }, style: { "--sidebar-width": "18rem" }, children: [{ tag: "div", classes: ["flex", "h-full", "w-full", "flex-col"], children: body(code, SIDEBAR_BASE) }] }, state(dark))
    const desktop = code.elements(tree(), state(dark))
    const differing = SIDEBAR_PROPERTIES.filter(([p]) => p === "part.menu-button" || p === "part.group-label").filter(([p, q]) => json(mobile, `${p}|${q}`) !== json(desktop, `${p}|${q}`)).map(([p, q]) => `${p} ${q}`)
    // Sheet's data-[side=left]:w-3/4 outranks the sidebar's w-(--sidebar-width) (an attribute selector
    // adds specificity), so the 18rem mobile width does not apply (DSC-174).
    const width = mobile.get("part.root|width")
    values.push({
      scenario: "mobile sheet", dark,
      backgroundColor: mobile.get("part.root|background-color")?.value ?? null, foregroundColor: mobile.get("part.root|foreground-color")?.value ?? null, paddingInlineStart: mobile.get("part.root|padding-inline-start")?.value ?? null,
      mobileWidthApplied: json(mobile, "part.root|width") === JSON.stringify({ kind: "length", px: 288 }), width: width?.value ?? { unevaluated: width?.error ?? null },
      menu: differing.length ? { status: "differs", differing } : { status: "same" },
    })
  }
  // Several groups and items: duplicates of the first group and item take its values.
  {
    const t = tree()
    const inner = t.children![0]!.children![1]!.children![0]!
    const content = inner.children!.find((c) => c.part === "part.content")!
    const group = content.children![0]!
    const menu = group.children!.find((c) => c.part === "part.group-content")!.children![0]!
    const first = menu.children![0]!
    const rename = (e: ElementSpec): ElementSpec => ({ ...e, ...(e.part ? { part: `${e.part}.2` } : {}), children: e.children?.map(rename) })
    ;(menu as { children?: readonly ElementSpec[] }).children = [first, rename(first), ...menu.children!.slice(1)]
    ;(content as { children?: readonly ElementSpec[] }).children = [group, rename(group)]
    const m = code.elements(t, state(false))
    const differing = SIDEBAR_PROPERTIES.filter(([p]) => ["part.group", "part.menu-item", "part.menu-button", "part.menu-sub-button"].includes(p)).filter(([p, q]) => json(m, `${p}|${q}`) !== json(m, `${p}.2|${q}`)).map(([p, q]) => `${p} ${q}`)
    values.push({ scenario: "two groups and two items", ...status(differing) })
  }
  return { coverage: "representative", values }
}

export function sidebarCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: SidebarCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: SIDEBAR_PROPERTIES, labels: { noParts: "sidebar", noStates: "rest" }, classes: () => [], tree: (a) => sidebarTree(code, sidebarShapeOf(a)), applies, expectedFlags: ["dark", "disabled", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream sidebar.tsx with button.tsx, input.tsx, separator.tsx and skeleton.tsx) of one sidebar as a composed tree (the provider's wrapper, the root with its gap, container and inner panel or the static column, the header with an input, the content with a group, its label, action and content, a menu with an item holding a menu button with its icon, an optional menu action, a badge and a submenu with a sub-item and sub-button, a skeleton item, a separator, the footer, the rail, and the inset main area with the trigger), over every side, variant and collapsible mode, expanded or collapsed, every menu button size, active, hovered, focused and disabled, the submenu button active or not, with and without a menu action, in both color modes and directions, at the canonical configuration and the desktop viewport (at and above md). Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size; the viewport at or above md (768 px), where the desktop rendering applies (sm and md media rules match).",
      "The parts are placed as upstream's documentation composes them: the trigger in the inset's header, the rail last in the sidebar.",
      "One group, item and submenu represent every copy: their classes do not depend on position or count (a representative scenario duplicates them).",
      "Hover is document-wide (ADR S6-93): the hovered state hovers the menu button, its item and the other controls together.",
    ],
    deferred: [
      { context: "geometry", note: "Positions, translations, the fixed container's offsets, the off-canvas slide, the gap's rotation for the right side, z-order and transitions are not compared; the expanded, collapsed and mobile layouts are verified in the browser (Step 7)." },
      { context: "hidden parts", note: "Icon mode hides the group action, menu actions, badges and submenus (group-data-[collapsible=icon]:hidden) and clips the content; display is outside the property vocabulary, so their values are compared as declared and their hiding is verified in the browser (Step 7)." },
      { context: "mobile", note: "Below 768 px the sidebar renders in a Sheet (useIsMobile, measured on the client after mounting); the sheet's surface, width and padding and the menu's values are a representative scenario; its focus trap, dismissal and hydration change are runtime behavior (Step 7)." },
      { context: "tooltip", note: "A collapsed menu button's tooltip renders through Tooltip's portal, shown only while collapsed and not on mobile (runtime, Step 7)." },
      { context: "persistence and shortcut", note: "The sidebar_state cookie written on every change and the Cmd or Ctrl with B shortcut are runtime behavior (Step 7); neither changes a compared declaration." },
      { context: "skeleton width", note: "The skeleton's text bar takes a random width between 50 and 90 % (an inline --skeleton-width); a fixed 70 % stands in." },
    ],
    notes: [
      "The icon-mode width of a floating or inset sidebar is the icon width plus 1rem (gap, 64 px) and plus 1rem and 2 px (container, 66 px); no token holds these sums, so they are not compared; the sidebar variant's icon width (48 px) is.",
      "The container's inner-edge border (border-r on the left side, border-l on the right) is a per-side width, outside the canonical border width; its color is the default border color, not the sidebar border.",
      "In icon mode the menu button's paddings come from important shorthands (p-2!, and p-0! for the large size), which the evaluator does not apply over the sides other rules set (pr-8 with an action); they are not compared and are verified in the browser (Step 7).",
      "The badge's and the show-on-hover action's active colors (peer-data-active/menu-button:) use the custom-variant alternative list, read since DSC-156 option A (2026-12-17): the badge's color is compared while its button is active.",
      "The rail's resize cursors, its offsets in off-canvas mode, the ltr and rtl translations, the content's hidden scrollbar and the forced-colors outline are listed among the unsupported selectors.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: sidebarScenarios(code),
    fixedParts: SIDEBAR_FIXED_PARTS,
    fixedProps: SIDEBAR_FIXED_PROPS,
  }, options)
}

// Figma: the Sidebar set draws the container (its root frame) and the inner panel; every other set
// draws its own part, SidebarMenuItem a menu button inside an item (its inline padding beside an
// action). Sets hold the sidebar props they have no property for (fixedProps, ADR S6-94).
const SET_PARTS: Record<string, readonly string[]> = {
  Sidebar: ["part.container", "part.inner"],
  SidebarProvider: ["part.wrapper"],
  SidebarHeader: ["part.header"],
  SidebarContent: ["part.content"],
  SidebarFooter: ["part.footer"],
  SidebarGroup: ["part.group"],
  SidebarGroupAction: ["part.group-action"],
  SidebarGroupContent: ["part.group-content"],
  SidebarGroupLabel: ["part.group-label"],
  SidebarMenu: ["part.menu"],
  SidebarMenuItem: ["part.menu-button"],
  SidebarMenuButton: ["part.menu-button", "part.menu-button-icon"],
  SidebarMenuAction: ["part.menu-action"],
  SidebarMenuBadge: ["part.menu-badge"],
  SidebarMenuSkeleton: ["part.menu-skeleton"],
  SidebarMenuSub: ["part.menu-sub"],
  SidebarMenuSubButton: ["part.menu-sub-button"],
  SidebarSeparator: ["part.separator"],
  SidebarInput: ["part.input"],
  SidebarRail: ["part.rail"],
  SidebarInset: ["part.inset"],
}
/** Widths Figma draws as canonical values (the others are sample sizes). */
const FIGMA_WIDTH = new Set(["part.container", "part.group-action", "part.menu-action", "part.rail"])
/** Buttons and rows drawn at a fixed height and centered: Figma draws no block padding for them. */
const FIXED_HEIGHT = new Set(["part.menu-button", "part.menu-sub-button", "part.menu-skeleton"])
const variant = (o: { assignment: CanonicalAssignment }) => o.assignment.props.get("prop.variant")

export const sidebarFigmaAdapter: FigmaParityAdapter = {
  properties: SIDEBAR_PROPERTIES,
  unsupported: {
    "ring-width": "Observed for the floating panel only (its 1 px stroke); Figma draws no focused control.",
    "ring-color": "Observed for the floating panel only (its 1 px stroke); Figma draws no focused control.",
  },
  labels: { noParts: "sidebar", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, width: () => FIGMA_WIDTH.has(part), ringFromStroke: ["part.inner"] }),
  applicability: (o, part, property) => {
    if (!SET_PARTS[o.set]?.includes(part) || !applies(o.assignment, part, property)) return "skip"
    // SidebarMenuItem: only the menu button's inline padding beside an action.
    if (o.set === "SidebarMenuItem" && !property.startsWith("padding-inline-")) return "skip"
    if (FIXED_HEIGHT.has(part) && property === "padding-block") return "skip"
    // Code sets the menu button's weight only while active (data-active:font-medium); at rest it inherits.
    if (part === "part.menu-button" && property === "font-weight" && !o.assignment.variables.get("state:state.active")) return "skip"
    // The action icons carry their color as an icon stroke, which is not read.
    if ((part === "part.group-action" || part === "part.menu-action") && property === "foreground-color") return "skip"
    // Bound only for the variants that set them (the floating panel's radius and ring, the floating and inset container's padding, the inset's radius).
    if (part === "part.inner" && property !== "background-color" && variant(o) !== "floating") return "skip"
    if (part === "part.container" && property.startsWith("padding-") && variant(o) === "sidebar") return "skip"
    if (part === "part.inset" && property === "radius" && variant(o) !== "inset") return "skip"
    return "compare"
  },
}

export const sidebarFigmaReport = (input: ComponentInputs) => figmaParityReport(input, sidebarFigmaAdapter)
