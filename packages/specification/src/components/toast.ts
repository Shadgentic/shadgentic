// Toast parity adapters: the pinned upstream toast.tsx on Base UI 1.9.0 Toast and the read-only
// Figma Toast sets (D14 as amended in Step 6e-7, DSC-001). Toaster renders, through a portal, the
// viewport (a polite live region) listing each toast the manager holds: the toast (Toast.Root) >
// content > type icon, a column with the title and description, the action and the close button.
// The action and close are the Button component (button.tsx), which owns their appearance. Adding,
// timers, stacking, swiping and announcements are Base UI runtime.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const TOAST_SOURCE = "apps/website/src/components/ui/toast.tsx"
/** Upstream sources the Toast evidence reads besides toast.tsx (its cache key): the action and close render Button. */
export const TOAST_SOURCES = [BUTTON_SOURCE]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
const PADDING = ["padding-inline-start", "padding-inline-end", "padding-block"]
export const TOAST_PROPERTIES: [string, string][] = [
  ...pairs("part.toast", "background-color", "foreground-color", "border-color", "border-width", "radius", "opacity", "ring-width", "ring-color"),
  ...pairs("part.content", ...PADDING, "gap", "opacity"),
  ...pairs("part.text", "gap"),
  ...pairs("part.icon", "icon-size", "foreground-color"),
  ...pairs("part.title", "font-size", "font-weight"),
  ...pairs("part.description", "font-size", "foreground-color"),
  ...pairs("part.close", "foreground-color", "radius"),
]
/** Button properties compared between the action or close and a standalone Button (the close's own foreground excepted). */
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"]

/** The icon types Toaster's list draws an icon for; any other type (default) draws none. */
export const ICON_TYPES = ["success", "info", "warning", "error", "loading"]

/** The priority: no rule of toast.tsx or button.tsx reads role or aria-hidden (exhaustive independence test). */
export const TOAST_FIXED_PROPS = [
  { id: "prop.priority", value: "low", reason: "High priority changes the toast's role to alertdialog and hides it from assistive technology until focused (aria-hidden); no rule of toast.tsx or button.tsx reads role or aria-hidden, so high changes no compared value (exhaustive independence test)." },
]

/** Parts held present in the enumeration (ADR S6-81): the reason recorded in every report. */
export const TOAST_FIXED_PARTS = ["part.toast", "part.content", "part.title", "part.description", "part.action", "part.close"].map((id) => ({
  id,
  reason: "One toast with its title, description, action and close: no compared declaration of toast.tsx or button.tsx reads another part's presence (sibling and descendant rules key only on data attributes of the toast and its content), so the part's absence changes no compared value of another part (exhaustive independence test).",
}))

interface Lists { viewport: string[]; toast: string[]; content: string[]; iconSlot: string[]; text: string[]; title: string[]; description: string[]; action: string[]; close: string[] }
export type ToastCode = ComponentCode & Lists & { iconClasses: Record<string, string[]>; button: (variant: string, size: string) => string[] }

const attrList = (text: string, pattern: RegExp, what: string) => {
  const m = pattern.exec(text)
  if (!m) throw new Error(`${TOAST_SOURCE}: ${what} cannot be read statically.`)
  return m[1]!.split(/\s+/).filter(Boolean)
}

export async function loadToastCode(repo: string): Promise<ToastCode> {
  const text = readFileSync(join(repo, TOAST_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, TOAST_SOURCE, slot)
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  // ToastAction and ToastClose render <Button variant size />: Base UI merges their className into Button's, which renders cn(buttonVariants({ variant, size, className })).
  const btn = (variant: string, size: string, extra: string[] = []) => button.cn(button.build({ variant, size }).join(" "), extra.join(" "))
  const lists: Lists = {
    viewport: s("toast-viewport"),
    toast: s("toast"),
    content: s("toast-content"),
    iconSlot: attrList(text, /data-slot="toast-icon"\s+className="([^"]+)"/, "the icon slot"),
    text: attrList(text, /<ToastIcon type=\{toastItem\.type\} \/>\s*<div className="([^"]+)"/, "the text column"),
    title: s("toast-title"),
    description: s("toast-description"),
    action: btn("outline", "sm", s("toast-action")),
    close: btn("ghost", "icon-sm", s("toast-close")),
  }
  // The svg classes per type: the error icon is destructive, the loading icon spins; the others have none.
  const iconClasses: Record<string, string[]> = Object.fromEntries(ICON_TYPES.map((t) => [t, []]))
  iconClasses.error = attrList(text, /<OctagonXIcon className="([^"]+)"/, "the error icon")
  iconClasses.loading = attrList(text, /<Loader2Icon className="([^"]+)"/, "the loading icon")
  const code = await componentCode(repo, [...Object.values(lists), ...Object.values(iconClasses), btn("outline", "sm"), btn("ghost", "icon-sm")], undefined, { composition: true })
  return { ...code, ...lists, iconClasses, button: (v, z) => btn(v, z) }
}

export interface ToastShape {
  type: string
  expanded: boolean
  behind: boolean
  limited: boolean
  focus: boolean
  /** Fixed in the enumeration (low); the independence test renders high. */
  priority?: string
  /** Fixed parts, all present in the enumeration; the independence test removes each. */
  toast?: boolean
  content?: boolean
  title?: boolean
  description?: boolean
  action?: boolean
  close?: boolean
}

/**
 * body > portal > viewport > toast > content > (icon slot > svg, text > (title, description), action,
 * close > svg): one toast of Toaster's list, with the attributes Base UI renders on the server.
 */
export function toastTree(code: ToastCode, s: ToastShape): ElementSpec {
  const has = (x: boolean | undefined) => x !== false
  const typed: Record<string, string> = s.type === "default" ? {} : { "data-type": s.type }
  const expanded: Record<string, string> = s.expanded ? { "data-expanded": "" } : {}
  const high = s.priority === "high"
  const icon: ElementSpec[] = ICON_TYPES.includes(s.type) ? [{ tag: "span", classes: code.iconSlot, attrs: { "data-slot": "toast-icon" }, children: [{ part: "part.icon", tag: "svg", classes: code.iconClasses[s.type]!, attrs: { "aria-hidden": "true" } }] }] : []
  const text: ElementSpec = {
    part: "part.text", tag: "div", classes: code.text,
    children: [
      ...(has(s.title) ? [{ part: "part.title", tag: "h2", classes: code.title, attrs: { "data-slot": "toast-title", ...typed } }] : []),
      ...(has(s.description) ? [{ part: "part.description", tag: "p", classes: code.description, attrs: { "data-slot": "toast-description", ...typed } }] : []),
    ],
  }
  const content: ElementSpec = {
    part: "part.content", tag: "div", classes: code.content, attrs: { "data-slot": "toast-content", ...expanded, ...(s.behind ? { "data-behind": "" } : {}) },
    children: [
      ...icon,
      text,
      ...(has(s.action) ? [{ part: "part.action", tag: "button", classes: code.action, attrs: { type: "button", "data-slot": "toast-action", ...typed } }] : []),
      ...(has(s.close) ? [{ part: "part.close", tag: "button", classes: code.close, attrs: { type: "button", "data-slot": "toast-close", "aria-label": "Close toast", ...typed, ...(s.expanded || s.focus ? {} : { "aria-hidden": "true" }) }, children: [{ tag: "svg", classes: [], attrs: { "aria-hidden": "true" } }] }] : []),
    ],
  }
  const toast: ElementSpec = {
    part: "part.toast", tag: "div", classes: code.toast,
    attrs: { "data-slot": "toast", role: high ? "alertdialog" : "dialog", "aria-modal": "false", ...(high && !s.focus ? { "aria-hidden": "true" } : {}), ...typed, ...expanded, ...(s.limited ? { "data-limited": "" } : {}) },
    style: { "--toast-index": "0", "--toast-offset-y": "0px", "--toast-swipe-movement-x": "0px", "--toast-swipe-movement-y": "0px" },
    ...(s.focus ? { focused: true } : {}),
    children: has(s.content) ? [content] : [],
  }
  const viewport: ElementSpec = { part: "part.viewport", tag: "div", classes: code.viewport, attrs: { "data-slot": "toast-viewport", role: "region", "aria-live": "polite", "aria-label": "Notifications" }, children: has(s.toast) ? [toast] : [] }
  return { tag: "body", classes: [], children: [{ tag: "div", classes: [], attrs: { "data-base-ui-portal": "" }, children: [viewport] }] }
}

const flag = (a: CanonicalAssignment, v: string) => a.variables.get(v) === true

export const toastShapeOf = (a: CanonicalAssignment): ToastShape => ({
  type: a.props.get("prop.type")!,
  expanded: flag(a, "state:state.expanded"),
  behind: flag(a, "state:state.behind"),
  limited: flag(a, "state:state.limited"),
  focus: flag(a, "state:state.focus-visible"),
})

/**
 * Toaster's list draws the icon only for the five icon types. The toast's ring color is compared
 * only while it is focused: without a ring width (shadow-lg declares the ring shadow variables) it
 * draws nothing.
 */
const applies = (a: CanonicalAssignment, part: string, property?: string) =>
  part === "part.icon" ? ICON_TYPES.includes(a.props.get("prop.type")!) : part === "part.toast" && property === "ring-color" ? flag(a, "state:state.focus-visible") : true

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/**
 * Representative scenarios: the action and the close equal standalone Buttons of their variant and
 * size placed in the same toast content (the close's own muted foreground excepted), at rest and
 * hovered, in both color modes.
 */
export function toastScenarios(code: ToastCode) {
  const values: Record<string, unknown>[] = []
  const base: ToastShape = { type: "success", expanded: false, behind: false, limited: false, focus: false }
  for (const dark of [false, true]) {
    for (const hover of [false, true]) {
      const state = { dark, dir: "ltr", hover } as CodeState
      const m = code.elements(toastTree(code, base), state)
      // The standalone Button sits in the same toast and content, so it inherits the same text color.
      const alone = (classes: string[]) => code.elements({ tag: "div", classes: code.toast, attrs: { "data-slot": "toast", role: "dialog" }, children: [{ tag: "div", classes: code.content, attrs: { "data-slot": "toast-content" }, children: [{ part: "part.x", tag: "button", classes, attrs: { type: "button", "data-slot": "button" }, children: [{ tag: "svg", classes: [] }] }] }] }, state)
      for (const [part, variant, size] of [["part.action", "outline", "sm"], ["part.close", "ghost", "icon-sm"]] as const) {
        const a = alone(code.button(variant, size))
        const compared = part === "part.close" ? BUTTON_PROPERTIES.filter((p) => p !== "foreground-color") : BUTTON_PROPERTIES
        const differing = compared.filter((p) => json(m, `${part}|${p}`) !== json(a, `part.x|${p}`))
        values.push({ scenario: `${part === "part.action" ? "action" : "close"} equals Button (${variant}, ${size})${hover ? ", hovered" : ""}`, dark, status: differing.length ? "differs" : "same", ...(differing.length ? { differing: Object.fromEntries(differing.map((p) => [p, { part: json(m, `${part}|${p}`), button: json(a, `part.x|${p}`) }])) } : {}) })
      }
    }
  }
  return { coverage: "representative", values }
}

export function toastCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ToastCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: TOAST_PROPERTIES, labels: { noParts: "toast", noStates: "collapsed" }, classes: () => [], tree: (a) => toastTree(code, toastShapeOf(a)), applies, expectedFlags: ["dark", "focusVisible", "hover"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream toast.tsx with button.tsx, classes merged as cn merges them) of one toast of Toaster's list in the viewport, as a composed tree that keeps the portal boundary: the toast, its content, the type icon, the text column with the title and description, the action and the close button, over every type, with the stack expanded or collapsed, behind or frontmost, limited or not, focused or not and hovered or not, in both color modes and directions, at the canonical configuration. The action and close are Buttons (representative equality scenarios). Stacking geometry, transitions, swiping and timers are Base UI runtime. Not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "Viewport narrower than the sm breakpoint for the viewport's placement (not compared).",
      "Base UI 1.9.0 Toast attributes as rendered on the server (role dialog or alertdialog, data-type when typed, data-expanded, data-limited, data-behind on the content; the close aria-hidden while the stack is collapsed and the toast unfocused); the stacking variables (--toast-index, --toast-offset-y, --toast-height, swipe movement) are set by Base UI at runtime and read only by transforms and heights, which are not compared.",
      "Hover is document-wide in the evaluator: hovering applies to the action and the close together.",
      "One toast in the enumeration; further toasts are siblings whose only differences are the runtime stacking variables and data-behind (enumerated).",
    ],
    deferred: [
      { context: "notification lifecycle", note: "Adding, updating and closing toasts, promises, timeouts and their pausing, the limit, and the F6 hotkey are the application's and Base UI runtime (Step 7)." },
      { context: "motion", note: "Stacking transforms and scaling, the entry (data-starting-style) and exit (data-ending-style) translations, swiping (data-swiping, data-swipe-direction) and the content's opacity transition are declarations outside the property vocabulary or runtime; reduced motion is unverified (Step 7)." },
    ],
    notes: [
      "The toast's shadow (shadow-lg), the viewport's max-w-sm placement and the stacking z-index are outside the property vocabulary and not compared.",
      "The title and the close's X icon have no color of their own: they inherit the toast's popover foreground; the close sets muted-foreground and foreground on hover. The icon slot sets the icon's color (text-toast-icon, equal to the toast's foreground in both modes); the error icon sets its own (destructive).",
      "The text column, the icon slot and the close's enlarged hit area (after:-inset-2) are internal to Toaster's list and Button; the hit area is not compared.",
      "toast, createToastManager and useToastManager are the manager API (runtime), not rendered parts.",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.icon", "part.text"] },
    representative: toastScenarios(code),
    fixedParts: TOAST_FIXED_PARTS,
    fixedProps: TOAST_FIXED_PROPS,
  }, options)
}

// Figma: the parts each set draws. ToastContent holds the icon, title, description and close as
// nested instances (their colors are read from those instances); the standalone sets draw sizes,
// radii and typography on their own.
const SET_PARTS: Record<string, readonly string[]> = {
  Toast: ["part.toast"],
  ToastContent: ["part.content", "part.text", "part.icon", "part.title", "part.description", "part.close"],
  ToastIcon: ["part.icon"],
  ToastTitle: ["part.title"],
  ToastDescription: ["part.description"],
  ToastClose: ["part.close"],
}

export const toastFigmaAdapter: FigmaParityAdapter = {
  properties: TOAST_PROPERTIES,
  unsupported: {
    "foreground-color": "Not observed for the toast, whose text belongs to its title, description and action, nor on the standalone ToastIcon and ToastClose sets, whose icon vector is nested in an instance the capture does not read; the icon's and the close's colors are read from ToastContent's instances.",
  },
  labels: { noParts: "toast", noStates: "collapsed" },
  observe: (o, part, property) => {
    if (property === "foreground-color" && (part === "part.toast" || ((part === "part.icon" || part === "part.close") && o.set !== "ToastContent"))) return undefined
    return figmaValue(o, part, property, { framePadding: true, ...(property === "foreground-color" && (part === "part.icon" || part === "part.close") ? { contentIcon: part } : {}) })
  },
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

export const toastFigmaReport = (input: ComponentInputs) => figmaParityReport(input, toastFigmaAdapter)
