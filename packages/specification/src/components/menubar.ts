// Menubar parity adapters: the pinned upstream menubar.tsx (Base UI Menubar), which renders the
// Dropdown Menu components (dropdown-menu.tsx) for its menus, triggers, content, items, labels,
// separators, shortcuts and submenus with its own classes merged in (cn), and Base UI Menu's
// CheckboxItem and RadioItem directly for its selection items (indicator at the start). The menus'
// composed tree is the shared one (menu.ts) with the trigger inside the bar.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { codeTools, componentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import { DROPDOWN_MENU_SOURCE } from "./dropdown-menu.ts"
import { MENU_DEFERRED, MENU_FIXED_PARTS, MENU_NOTES, MENU_PROPERTIES, menuFigmaAdapter, menuShapeOf, menuTree, type MenuCode, type MenuShape } from "./menu.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"

export const MENUBAR_SOURCE = "apps/website/src/components/ui/menubar.tsx"
/** Upstream sources the Menubar evidence reads besides menubar.tsx (its cache key). */
export const MENUBAR_SOURCES = [DROPDOWN_MENU_SOURCE]

export const MENUBAR_PROPERTIES: [string, string][] = [
  ["part.root", "height"], ["part.root", "gap"], ["part.root", "radius"], ["part.root", "border-width"], ["part.root", "border-color"],
  ["part.trigger", "font-size"], ["part.trigger", "font-weight"], ["part.trigger", "radius"],
  ["part.trigger", "padding-inline-start"], ["part.trigger", "padding-inline-end"], ["part.trigger", "padding-block"], ["part.trigger", "background-color"],
  ...MENU_PROPERTIES,
]

/** The bar's orientation: no rule of either file reads data-orientation (independence test). */
export const MENUBAR_FIXED_PROPS = [{ id: "prop.orientation", value: "horizontal", reason: "No rule of menubar.tsx or dropdown-menu.tsx reads the bar's data-orientation, so vertical changes no compared value (exhaustive independence test)." }]

export type MenubarCode = MenuCode & { root: string[] }

export async function loadMenubarCode(repo: string): Promise<MenubarCode> {
  const text = readFileSync(join(repo, MENUBAR_SOURCE), "utf8")
  const dd = readFileSync(join(repo, DROPDOWN_MENU_SOURCE), "utf8")
  const { cn } = codeTools(repo)
  const own = (slot: string) => slotLiterals(text, MENUBAR_SOURCE, slot ? `menubar-${slot}` : "menubar")
  const base = (slot: string) => slotLiterals(dd, DROPDOWN_MENU_SOURCE, `dropdown-menu-${slot}`)
  // A Menubar part renders the Dropdown Menu part with its classes merged in: cn(dropdown, menubar).
  const merged = (slot: string, ...lists: string[][]) => cn(...lists.map((l) => l.join(" ")), own(slot).join(" ")).split(/\s+/)
  const plain = (at: number, what: string) => {
    const m = /className="([^"]+)"/.exec(text.slice(text.lastIndexOf("<span", at)))
    if (!m) throw new Error(`${MENUBAR_SOURCE}: no class list for ${what}.`)
    return m[1]!.split(/\s+/)
  }
  const positioner = /className="([^"]+)"/.exec(dd.slice(dd.indexOf("Positioner")))?.[1]?.split(/\s+/)
  const chevron = /<ChevronRightIcon className="([^"]+)"/.exec(dd)?.[1]?.split(/\s+/)
  if (!positioner || !chevron) throw new Error(`${DROPDOWN_MENU_SOURCE}: no positioner or chevron.`)
  const content = base("content")
  // MenubarSubContent renders DropdownMenuSubContent, which renders DropdownMenuContent.
  const subPopup = cn(content.join(" "), cn(base("sub-content").join(" "), own("sub-content").join(" "))).split(/\s+/)
  const lists = {
    root: own(""),
    trigger: own("trigger"),
    positioner,
    popup: merged("content", content),
    label: merged("label", base("label")),
    item: merged("item", base("item")),
    shortcut: merged("shortcut", base("shortcut")),
    separator: merged("separator", base("separator")),
    checkboxItem: own("checkbox-item"),
    checkboxIndicator: plain(text.indexOf("CheckboxItemIndicator"), "the checkbox item indicator"),
    radioItem: own("radio-item"),
    radioIndicator: plain(text.indexOf("RadioItemIndicator"), "the radio item indicator"),
    subTrigger: merged("sub-trigger", base("sub-trigger")),
    subChevron: chevron,
    subPopup,
  }
  const code = await componentCode(repo, Object.values(lists), undefined, { composition: true })
  return { ...code, ...lists, slug: "menubar", indicatorSlots: false }
}

export interface MenubarShape extends MenuShape {
  hover: boolean
  /** The bar's orientation (fixed at horizontal in the enumeration; the independence test renders vertical). */
  orientation?: string
}

/** body > [menubar > trigger, portal > positioner > popup > (…), portal > positioner > sub-popup]: the shared menu tree with the trigger in the bar. */
export function menubarTree(code: MenubarCode, s: MenubarShape): ElementSpec {
  const tree = menuTree(code, s)
  const trigger: ElementSpec = {
    part: "part.trigger",
    tag: "button",
    classes: code.trigger,
    attrs: { type: "button", role: "menuitem", "data-slot": "menubar-trigger", "aria-haspopup": "menu", "aria-expanded": String(s.open), tabindex: "-1", ...(s.open ? { "data-popup-open": "" } : {}) },
  }
  const root: ElementSpec = { part: "part.root", tag: "div", classes: code.root, attrs: { role: "menubar", "data-slot": "menubar", "data-orientation": s.orientation ?? "horizontal", "data-modal": "" }, children: [trigger] }
  return { ...tree, children: [root, ...tree.children!.slice(1)] }
}

export const menubarShapeOf = (a: CanonicalAssignment): MenubarShape => ({ ...menuShapeOf(a), hover: a.variables.get("state:state.hover") === true })

export function menubarCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: MenubarCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: MENUBAR_PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a: CanonicalAssignment) => menubarTree(code, menubarShapeOf(a)), expectedFlags: ["dark", "disabled", "expanded", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream menubar.tsx with the dropdown-menu.tsx parts it renders, classes merged as cn merges them) of the bar, a top-level trigger, its menu popup with a label, an item (default or destructive) with icon and shortcut, a separator, checkbox and radio items with their indicators, a sub-trigger with its chevron and the submenu popup, as a composed tree that keeps both portal boundaries, over every requested side and alignment, item variant, open and closing, hover, highlighted, disabled, checked and submenu-open combination, in both color modes and directions, at the canonical Menu (Default) and Menu Accent (Subtle) configuration. Moving between menus, interaction, selection and positioning are Base UI runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size; Menu Default and Menu Accent Subtle (the only configuration the pinned code realizes, DSC-114).", "Base UI 1.9.0 Menubar and Menu attributes, identical in 1.6.0 (DSC-006, OI-011); the highlighted item holds focus (:focus).", "One top-level menu in the enumeration; further menus are independent siblings in the bar (representative scenario)."],
    deferred: [...MENU_DEFERRED, { context: "menubar", note: "Moving between top-level menus with the arrow keys, opening the next menu while one is open, Home and End, hover switching and the bar's modal state are Base UI runtime (Step 7)." }],
    notes: [...MENU_NOTES, "The bar's p-[3px] padding has no token and is not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.item-icon", "part.checkbox-indicator", "part.radio-indicator", "part.sub-chevron"] },
    representative: menubarScenarios(code),
    fixedParts: MENU_FIXED_PARTS,
    fixedProps: MENUBAR_FIXED_PROPS,
  }, options)
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/** Representative scenarios: a second, closed menu's trigger equals the first's closed trigger; inset in both directions. */
export function menubarScenarios(code: MenubarCode) {
  const shape = (s: Partial<MenubarShape> = {}): MenubarShape => ({ open: true, side: "bottom", align: "start", variant: "default", highlighted: false, disabled: false, checked: true, submenuOpen: false, hover: false, ...s })
  const LTR = { dark: false, dir: "ltr" } as never
  const values: Record<string, unknown>[] = []
  const two = menubarTree(code, shape())
  const bar = two.children![0]!
  const second: ElementSpec = { ...bar.children![0]!, part: "part.second-trigger", attrs: { ...bar.children![0]!.attrs, "aria-expanded": "false" } }
  delete (second.attrs as Record<string, string>)["data-popup-open"]
  const m = code.elements({ ...two, children: [{ ...bar, children: [...bar.children!, second] }, ...two.children!.slice(1)] }, LTR)
  const closed = code.elements(menubarTree(code, shape({ open: false })), LTR)
  const props = MENUBAR_PROPERTIES.filter(([p]) => p === "part.trigger").map(([, q]) => q)
  const differing = props.filter((q) => json(m, `part.second-trigger|${q}`) !== json(closed, `part.trigger|${q}`))
  values.push({ scenario: "second menu's closed trigger", status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
  for (const dir of ["ltr", "rtl"] as const) {
    const i = code.elements(menubarTree(code, shape({ inset: true })), { dark: false, dir } as never)
    values.push({ scenario: "inset", dir, status: "recorded", ...Object.fromEntries(["part.label", "part.item", "part.checkbox-item", "part.radio-item", "part.sub-trigger"].map((p) => [p, [json(i, `${p}|padding-inline-start`), json(i, `${p}|padding-inline-end`)]])) })
  }
  return { coverage: "representative", values }
}

/** Figma: the shared menu adapter over Menubar's properties (its bar, trigger and menus' sets). */
export const menubarFigmaAdapter: FigmaParityAdapter = { ...menuFigmaAdapter, properties: MENUBAR_PROPERTIES }
export const menubarFigmaReport = (input: ComponentInputs) => figmaParityReport(input, menubarFigmaAdapter)
