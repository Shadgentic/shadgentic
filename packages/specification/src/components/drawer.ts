// Drawer parity adapters: the pinned upstream drawer.tsx (Base UI Drawer, not vaul: Root, Trigger,
// Portal, Backdrop, Viewport, Popup, Content, Title, Description) and the read-only Figma Drawer
// sets. Base UI sets data-swipe-direction on the popup; Drawer adds data-swipe-axis and, with snap
// points, data-snap-points. The swipe handle's visible bar is its ::after pseudo-element. Sizes,
// transforms, swiping, snapping and nesting come from runtime custom properties and are never
// computed here.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { contentOf, findLayer, modalContent, modalTree, openAttrs, withLayer, type ModalContent } from "./overlay.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const DRAWER_SOURCE = "apps/website/src/components/ui/drawer.tsx"

const PROPERTIES: [string, string][] = [
  ["part.backdrop", "background-color"],
  ["part.popup", "background-color"], ["part.popup", "foreground-color"], ["part.popup", "font-size"],
  ["part.popup", "border-block-start-width"], ["part.popup", "border-block-end-width"], ["part.popup", "border-color"],
  ["part.handle-bar", "background-color"], ["part.handle-bar", "height"], ["part.handle-bar", "width"], ["part.handle-bar", "radius"],
  ["part.header", "padding-inline-start"], ["part.header", "padding-inline-end"], ["part.header", "padding-block-start"], ["part.header", "gap"],
  ["part.footer", "padding-inline-start"], ["part.footer", "padding-inline-end"], ["part.footer", "padding-block-end"], ["part.footer", "gap"],
  ["part.title", "font-size"], ["part.title", "font-weight"], ["part.title", "foreground-color"],
  ["part.description", "foreground-color"], ["part.description", "font-size"],
]

type Lists = { backdrop: string[]; viewport: string[]; popup: string[]; handle: string[]; content: string[]; header: string[]; title: string[]; description: string[]; footer: string[] }
export type DrawerCode = ComponentCode & Lists

export async function loadDrawerCode(repo: string): Promise<DrawerCode> {
  const text = readFileSync(join(repo, DRAWER_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, DRAWER_SOURCE, slot)
  const viewport = /data-slot="drawer-viewport"[\s\S]*?className="([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  const content = /data-slot="drawer-content"[\s\S]*?className=\{cn\(\s*"([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  if (!viewport || !content) throw new Error(`${DRAWER_SOURCE}: no viewport or content class list.`)
  const lists: Lists = { backdrop: s("drawer-overlay"), viewport, popup: s("drawer-popup"), handle: s("drawer-swipe-handle"), content, header: s("drawer-header"), title: s("drawer-title"), description: s("drawer-description"), footer: s("drawer-footer") }
  const code = await componentCode(repo, Object.values(lists), undefined, { composition: true })
  return { ...code, ...lists }
}

export interface DrawerShape extends ModalContent {
  open: boolean
  direction: string
  modal?: string
  backdrop?: boolean
  handle?: boolean
  snapPoints?: boolean
}

const axisOf = (direction: string) => (direction === "down" || direction === "up" ? "y" : "x")

/** body > [trigger, portal > (backdrop?, viewport > popup > (handle?, content > (header, footer)))]. */
export function drawerTree(code: DrawerCode, s: DrawerShape): ElementSpec {
  const snap: Record<string, string> = s.snapPoints ? { "data-snap-points": "" } : {}
  const popup: ElementSpec = {
    part: "part.popup",
    tag: "div",
    classes: code.popup,
    attrs: { "data-slot": "drawer-popup", role: "dialog", "data-swipe-direction": s.direction, "data-swipe-axis": axisOf(s.direction), ...snap, ...openAttrs(s.open) },
    children: [
      ...(s.handle ? [{ part: "part.handle", tag: "div", classes: code.handle, attrs: { "data-slot": "drawer-swipe-handle", "aria-hidden": "true" }, pseudo: { after: "part.handle-bar" } }] : []),
      { part: "part.content", tag: "div", classes: code.content, attrs: { "data-slot": "drawer-content" }, children: modalContent("drawer", code, s) },
    ],
  }
  const viewport: ElementSpec = { part: "part.viewport", tag: "div", classes: code.viewport, attrs: { "data-slot": "drawer-viewport", "data-modal": s.modal ?? "true", ...openAttrs(s.open) }, children: [popup] }
  return modalTree({ part: "part.trigger", tag: "button", classes: [], attrs: { type: "button", "data-slot": "drawer-trigger" } }, [...(s.backdrop ? [{ part: "part.backdrop", tag: "div", classes: code.backdrop, attrs: { "data-slot": "drawer-overlay", role: "presentation", ...snap, ...openAttrs(s.open) } }] : []), viewport])
}

const flag = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) === true
const tree = (code: DrawerCode, a: CanonicalAssignment) =>
  drawerTree(code, { open: a.variables.get("state:state.open") === true, direction: a.props.get("prop.swipe-direction")!, modal: a.props.get("prop.modal"), backdrop: flag(a, "part.backdrop"), handle: flag(a, "part.handle"), ...contentOf(a) })
/** The popup's block borders exist for down (border-t) and up (border-b); the bar exists with the handle. */
const applies = (a: CanonicalAssignment, part: string, property?: string) => {
  if (["part.header", "part.title", "part.description", "part.footer", "part.backdrop"].includes(part)) return flag(a, part)
  if (part === "part.handle-bar") return flag(a, "part.handle")
  const direction = a.props.get("prop.swipe-direction")
  if (property === "border-block-start-width") return direction === "down"
  if (property === "border-block-end-width") return direction === "up"
  return true
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/** Representative scenarios: every direction's border and handle bar in both directions, and the backdrop with and without snap points. */
export function drawerScenarios(code: DrawerCode) {
  const values: Record<string, unknown>[] = []
  for (const direction of ["down", "up", "left", "right"])
    for (const dir of ["ltr", "rtl"] as const) {
      const m = code.elements(drawerTree(code, { open: true, direction, handle: true, backdrop: true }), { dark: false, dir } as CodeState)
      values.push({ scenario: "border and handle by direction", direction, dir, status: "recorded", borders: ["top", "right", "bottom", "left"].map((s) => json(m, `part.popup|border-${s}-width`)), bar: [json(m, "part.handle-bar|width"), json(m, "part.handle-bar|height")] })
    }
  for (const snapPoints of [false, true]) {
    const m = code.elements(drawerTree(code, { open: true, direction: "down", backdrop: true, snapPoints }), { dark: false, dir: "ltr" } as CodeState)
    values.push({ scenario: "backdrop with snap points", snapPoints, status: "recorded", background: json(m, "part.backdrop|background-color") })
  }
  return { coverage: "representative", values }
}

export function drawerCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: DrawerCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a) => tree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream drawer.tsx) of the backdrop, the popup in each swipe direction, the swipe handle's bar (its ::after) and the optional header, title, description and footer, as a composed tree that keeps the portal boundary, over every modal setting, open and closing, every presence of the optional parts, in both color modes and directions. Sizes, transforms, swiping, snapping, nesting and their custom properties are runtime and never computed. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 Drawer sets data-swipe-direction on the popup; Drawer sets data-swipe-axis, data-modal on the viewport and data-snap-points with snap points (DSC-006, OI-011).", "The backdrop is present only when modal is true (the enumeration also covers its absence for every modal value).", "Viewport narrower than the md breakpoint."],
    deferred: [
      { context: "gestures", note: "Swiping, velocity, snap points, nested drawers, the swipe progress and every custom property they drive (--drawer-*, --stack-*) are Base UI runtime (Step 7)." },
      { context: "modal behavior", note: "Focus trapping, inertness, scroll locking, Escape and outside dismissal are Base UI runtime (Step 7)." },
    ],
    notes: ["The popup's corner radius (rounded-t-xl and the other single-edge radii) and its left and right borders are physical and partial, outside the compared properties; scenarios record the borders.", "The handle bar's radius is rounded-full, an infinite radius (OI-013).", "Transitions, transforms and the bleed (::after on the popup) are declarations, not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.handle-bar"] },
    representative: drawerScenarios(code),
  }, options)
}

const TEXT_PROPERTIES = new Set(["font-size", "foreground-color", "line-height"])

export const drawerFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "content", noStates: "closed" },
  // The popup's own text is its body (the children slot in the content), not the header's title;
  // the footer's items are laid out by its children slot.
  observe: (o, part, property) => {
    const sample = part === "part.popup" && TEXT_PROPERTIES.has(property) ? findLayer(o.layers.get(part), "children") : part === "part.footer" && property === "gap" ? findLayer(o.layers.get(part), "children") : undefined
    return figmaValue(withLayer(o, part, sample), part, property, { framePadding: true, width: () => part === "part.handle-bar" })
  },
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) ? "compare" : "skip"),
}

const SET_PARTS: Record<string, readonly string[]> = { Drawer: ["part.popup", "part.handle-bar"], DrawerHeader: ["part.header"], DrawerFooter: ["part.footer"], DrawerTitle: ["part.title"], DrawerDescription: ["part.description"] }

export const drawerFigmaReport = (input: ComponentInputs) => figmaParityReport(input, drawerFigmaAdapter)
