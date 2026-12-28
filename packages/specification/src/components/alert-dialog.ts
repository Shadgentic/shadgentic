// Alert Dialog parity adapters: the pinned upstream alert-dialog.tsx (Base UI AlertDialog: always
// modal, no outside-press dismissal) and the read-only Figma Alert Dialog sets. AlertDialogAction
// and AlertDialogCancel are the Button component (button.tsx); Button owns their appearance. The
// Cancel button's variant and size style only that Button, so the enumeration holds them at their
// defaults (fixed props) and scenarios cover every value.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { BUTTON_SOURCE } from "./input-group.ts"
import { contentOf, findLayer, modalContent, modalTree, openAttrs, withLayer, type ModalContent } from "./overlay.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const ALERT_DIALOG_SOURCE = "apps/website/src/components/ui/alert-dialog.tsx"
/** Upstream sources the Alert Dialog evidence reads besides alert-dialog.tsx (its cache key). */
export const ALERT_DIALOG_SOURCES = [BUTTON_SOURCE]

const PROPERTIES: [string, string][] = [
  ["part.backdrop", "background-color"],
  ["part.popup", "background-color"], ["part.popup", "foreground-color"], ["part.popup", "radius"],
  ["part.popup", "padding-inline-start"], ["part.popup", "padding-inline-end"], ["part.popup", "padding-block"], ["part.popup", "gap"],
  ["part.popup", "ring-width"], ["part.popup", "ring-color"],
  ["part.header", "gap"],
  ["part.media", "width"], ["part.media", "height"], ["part.media", "radius"], ["part.media", "background-color"], ["part.icon", "icon-size"],
  ["part.title", "font-size"], ["part.title", "font-weight"],
  ["part.description", "foreground-color"], ["part.description", "font-size"],
  ["part.footer", "background-color"], ["part.footer", "padding-inline-start"], ["part.footer", "padding-inline-end"], ["part.footer", "padding-block"],
  ["part.footer", "gap"], ["part.footer", "border-block-start-width"], ["part.footer", "border-color"],
]
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"]

/** The Cancel button's variant and size style only that Button; every value is a scenario and a test proves no compared value depends on them. */
export const ALERT_DIALOG_FIXED_PROPS = [
  { id: "prop.cancel-variant", value: "outline", reason: "styles only the Cancel button, which is the Button component (Button owns it); every variant is a scenario" },
  { id: "prop.cancel-size", value: "default", reason: "styles only the Cancel button (Button owns it); every size is a scenario" },
]

type Lists = { backdrop: string[]; popup: string[]; header: string[]; media: string[]; title: string[]; description: string[]; footer: string[] }
export type AlertDialogCode = ComponentCode & Lists & { button: (variant: string, size: string) => string[]; variants: string[]; sizes: string[] }

export async function loadAlertDialogCode(repo: string): Promise<AlertDialogCode> {
  const text = readFileSync(join(repo, ALERT_DIALOG_SOURCE), "utf8")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const s = (slot: string) => slotLiterals(text, ALERT_DIALOG_SOURCE, slot)
  const lists: Lists = { backdrop: s("alert-dialog-overlay"), popup: s("alert-dialog-content"), header: s("alert-dialog-header"), media: s("alert-dialog-media"), title: s("alert-dialog-title"), description: s("alert-dialog-description"), footer: s("alert-dialog-footer") }
  const btn = (variant: string, size: string) => button.cn(button.build({ variant, size }).join(" "))
  const variants = Object.keys(button.variants.variant!)
  const sizes = Object.keys(button.variants.size!)
  const code = await componentCode(repo, [...Object.values(lists), ...variants.flatMap((v) => sizes.map((z) => btn(v, z)))], undefined, { composition: true })
  return { ...code, ...lists, button: btn, variants, sizes }
}

export interface AlertDialogShape extends ModalContent {
  open: boolean
  size: string
  media?: boolean
  action?: boolean
  cancel?: boolean
  cancelVariant?: string
  cancelSize?: string
}

/** body > [trigger, portal > (backdrop, popup[data-size] > (header > (media?, title?, description?), footer > (cancel?, action?)))]. */
export function alertDialogTree(code: AlertDialogCode, s: AlertDialogShape): ElementSpec {
  const button = (part: string, slot: string, classes: string[]): ElementSpec => ({ part, tag: "button", classes, attrs: { type: "button", "data-slot": slot } })
  const footer = [
    ...(s.cancel ? [button("part.cancel", "alert-dialog-cancel", code.button(s.cancelVariant ?? "outline", s.cancelSize ?? "default"))] : []),
    ...(s.action ? [button("part.action", "alert-dialog-action", code.button("default", "default"))] : []),
  ]
  const content = modalContent("alert-dialog", code, s, footer)
  if (s.media) {
    const media: ElementSpec = { part: "part.media", tag: "div", classes: code.media, attrs: { "data-slot": "alert-dialog-media" }, children: [{ part: "part.icon", tag: "svg", classes: [] }] }
    const header = content.find((c) => c.part === "part.header")
    if (header) header.children = [media, ...(header.children ?? [])]
    else content.unshift(media)
  }
  const popup: ElementSpec = { part: "part.popup", tag: "div", classes: code.popup, attrs: { "data-slot": "alert-dialog-content", "data-size": s.size, role: "alertdialog", "aria-modal": "true", ...openAttrs(s.open) }, children: content }
  return modalTree({ part: "part.trigger", tag: "button", classes: [], attrs: { type: "button", "data-slot": "alert-dialog-trigger" } }, [{ part: "part.backdrop", tag: "div", classes: code.backdrop, attrs: { "data-slot": "alert-dialog-overlay", role: "presentation", ...openAttrs(s.open) } }, popup])
}

const flag = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) === true
const tree = (code: AlertDialogCode, a: CanonicalAssignment) =>
  alertDialogTree(code, { open: a.variables.get("state:state.open") === true, size: a.props.get("prop.size")!, ...contentOf(a), media: flag(a, "part.media"), action: flag(a, "part.action"), cancel: flag(a, "part.cancel"), cancelVariant: a.props.get("prop.cancel-variant"), cancelSize: a.props.get("prop.cancel-size") })
const applies = (a: CanonicalAssignment, part: string) => (part === "part.icon" ? flag(a, "part.media") : !["part.header", "part.media", "part.title", "part.description", "part.footer"].includes(part) || flag(a, part))

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/**
 * Representative scenarios: the Action and every Cancel variant and size equal standalone Buttons
 * placed in the same popup (outline and ghost Buttons inherit the popup's text color).
 */
export function alertDialogScenarios(code: AlertDialogCode) {
  const LTR = { dark: false, dir: "ltr" } as CodeState
  const alone = (classes: string[]) => code.elements({ tag: "div", classes: code.popup, attrs: { "data-open": "", "data-size": "default" }, children: [{ part: "part.x", tag: "button", classes, attrs: { type: "button", "data-slot": "button" } }] }, LTR)
  const values: Record<string, unknown>[] = []
  for (const [part, variant, size] of [["part.action", "default", "default"], ...code.variants.flatMap((v) => code.sizes.map((z) => ["part.cancel", v, z]))] as [string, string, string][]) {
    const m = code.elements(alertDialogTree(code, { open: true, size: "default", footer: true, action: true, cancel: true, cancelVariant: variant, cancelSize: size }), LTR)
    const a = alone(code.button(variant, size))
    const differing = BUTTON_PROPERTIES.filter((p) => json(m, `${part}|${p}`) !== json(a, `part.x|${p}`))
    values.push({ scenario: "action or cancel equals Button", part, variant, size, status: differing.length ? "mismatch" : "match", ...(differing.length ? { differing } : {}) })
  }
  return { coverage: "representative", values }
}

export function alertDialogCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: AlertDialogCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a) => tree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream alert-dialog.tsx with button.tsx) of the backdrop, the popup at each size and its optional header, media, title, description, footer, action and cancel, as a composed tree that keeps the portal boundary, open and closing, in both color modes and directions. The Cancel button's variant and size are fixed in the enumeration (Button-owned; every value is an equality scenario and a test proves the independence). Opening, focus management, inertness and dismissal are Base UI runtime; the action is the consumer's. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Viewport narrower than the sm breakpoint: the default size's sm: layout (left-aligned header, row footer) does not apply.", "Base UI 1.9.0 AlertDialog: always modal, no outside-press dismissal (DSC-006, OI-011)."],
    deferred: [
      { context: "modal behavior", note: "Opening, initial focus, focus trapping, inertness, Escape dismissal and the Cancel button closing the dialog are Base UI runtime (Step 7)." },
      { context: "layout", note: "The header grid with media, the size-dependent maximum width and the small size's two-column footer are layout, not compared." },
    ],
    notes: ["With media the header's column gap widens (has-data-[slot=alert-dialog-media]:gap-x-4); gap reads the column gap.", "The footer bleeds to the popup's edges with negative margins; margins are outside the property vocabulary.", "Enter and exit animations are declarations, not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.icon"] },
    representative: alertDialogScenarios(code),
    fixedProps: ALERT_DIALOG_FIXED_PROPS,
  }, options)
}

export const alertDialogFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "content", noStates: "closed" },
  // Figma's header lays the media beside a text frame: its own gap is the media's (the code's
  // gap-x-4), and the text frame's gap separates the title and the description (the code's gap-1.5).
  observe: (o, part, property) => {
    const sample = part === "part.header" && property === "gap" && o.assignment.variables.get("part:part.media") !== true ? findLayer(o.layers.get(part), "text") : undefined
    return figmaValue(withLayer(o, part, sample), part, property, { framePadding: true, ringFromStroke: ["part.popup"], width: () => part === "part.media" })
  },
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

const SET_PARTS: Record<string, readonly string[]> = { AlertDialogContent: ["part.popup"], AlertDialogHeader: ["part.header"], AlertDialogMedia: ["part.media"], AlertDialogFooter: ["part.footer"], AlertDialogTitle: ["part.title"], AlertDialogDescription: ["part.description"] }

export const alertDialogFigmaReport = (input: ComponentInputs) => figmaParityReport(input, alertDialogFigmaAdapter)
