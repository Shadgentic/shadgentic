// Dialog parity adapters: the pinned upstream dialog.tsx (Base UI Dialog: Root, Trigger, Portal,
// Backdrop, Popup, Close, Title, Description) and the read-only Figma Dialog sets. The corner close
// button and the footer's Close are the Button component (button.tsx); Button owns their
// appearance. Opening, focus management, inertness, scroll locking and dismissal are Base UI runtime.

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

export const DIALOG_SOURCE = "apps/website/src/components/ui/dialog.tsx"
/** Upstream sources the Dialog evidence reads besides dialog.tsx (its cache key). */
export const DIALOG_SOURCES = [BUTTON_SOURCE]

const PROPERTIES: [string, string][] = [
  ["part.backdrop", "background-color"],
  ["part.popup", "background-color"], ["part.popup", "foreground-color"], ["part.popup", "font-size"], ["part.popup", "radius"],
  ["part.popup", "padding-inline-start"], ["part.popup", "padding-inline-end"], ["part.popup", "padding-block"], ["part.popup", "gap"],
  ["part.popup", "ring-width"], ["part.popup", "ring-color"],
  ["part.header", "gap"],
  ["part.title", "font-size"], ["part.title", "font-weight"], ["part.title", "foreground-color"], ["part.title", "line-height"],
  ["part.description", "foreground-color"], ["part.description", "font-size"],
  ["part.footer", "background-color"], ["part.footer", "padding-inline-start"], ["part.footer", "padding-inline-end"], ["part.footer", "padding-block"],
  ["part.footer", "gap"], ["part.footer", "border-block-start-width"], ["part.footer", "border-color"],
]
/** Button properties compared between a close button and a standalone Button. */
const BUTTON_PROPERTIES = ["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "font-weight"]

type Lists = { backdrop: string[]; popup: string[]; header: string[]; title: string[]; description: string[]; footer: string[] }
export type DialogCode = ComponentCode & Lists & { close: string[]; footerClose: string[]; button: (variant: string, size: string) => string[] }

export async function loadDialogCode(repo: string): Promise<DialogCode> {
  const text = readFileSync(join(repo, DIALOG_SOURCE), "utf8")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const s = (slot: string) => slotLiterals(text, DIALOG_SOURCE, slot)
  const lists: Lists = { backdrop: s("dialog-overlay"), popup: s("dialog-content"), header: s("dialog-header"), title: s("dialog-title"), description: s("dialog-description"), footer: s("dialog-footer") }
  const corner = /<Button\s+variant="ghost"\s+className="([^"]+)"\s+size="icon-sm"/.exec(text)?.[1]
  if (!corner) throw new Error(`${DIALOG_SOURCE}: no close button.`)
  // Button renders cn(buttonVariants({ variant, size, className })).
  const btn = (variant: string, size: string, extra = "") => button.cn(button.build({ variant, size }).join(" "), extra)
  const close = btn("ghost", "icon-sm", corner)
  const footerClose = btn("outline", "default")
  const code = await componentCode(repo, [...Object.values(lists), close, footerClose, btn("ghost", "icon-sm")], undefined, { composition: true })
  return { ...code, ...lists, close, footerClose, button: (v, z) => btn(v, z) }
}

export interface DialogShape extends ModalContent {
  open: boolean
  close?: boolean
  footerClose?: boolean
}

/** body > [trigger, portal > (backdrop, popup > (header, footer, close))]. */
export function dialogTree(code: DialogCode, s: DialogShape): ElementSpec {
  const button = (part: string, classes: string[], slot?: string): ElementSpec => ({ part, tag: "button", classes, attrs: { type: "button", "data-slot": slot ?? "button" }, children: [{ tag: "svg", classes: [] }] })
  const popup: ElementSpec = {
    part: "part.popup",
    tag: "div",
    classes: code.popup,
    attrs: { "data-slot": "dialog-content", role: "dialog", "aria-modal": "true", ...openAttrs(s.open) },
    children: [
      ...modalContent("dialog", code, s, s.footerClose ? [button("part.footer-close", code.footerClose)] : []),
      ...(s.close ? [button("part.close", code.close, "dialog-close")] : []),
    ],
  }
  return modalTree({ part: "part.trigger", tag: "button", classes: [], attrs: { type: "button", "data-slot": "dialog-trigger" } }, [{ part: "part.backdrop", tag: "div", classes: code.backdrop, attrs: { "data-slot": "dialog-overlay", role: "presentation", ...openAttrs(s.open) } }, popup])
}

const flag = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) === true
const tree = (code: DialogCode, a: CanonicalAssignment) => dialogTree(code, { open: a.variables.get("state:state.open") === true, ...contentOf(a), close: flag(a, "part.close"), footerClose: true })
const applies = (a: CanonicalAssignment, part: string) => !["part.header", "part.title", "part.description", "part.footer"].includes(part) || flag(a, part)

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/**
 * Representative scenarios: the corner and footer close buttons equal standalone Buttons of their
 * variant and size placed in the same popup (a ghost or outline Button inherits the popup's text color).
 */
export function dialogScenarios(code: DialogCode) {
  const LTR = { dark: false, dir: "ltr" } as CodeState
  const m = code.elements(dialogTree(code, { open: true, close: true, footer: true, footerClose: true }), LTR)
  const alone = (classes: string[]) => code.elements({ tag: "div", classes: code.popup, attrs: { "data-open": "" }, children: [{ part: "part.x", tag: "button", classes, attrs: { type: "button", "data-slot": "button" }, children: [{ tag: "svg", classes: [] }] }] }, LTR)
  const values = ([["part.close", code.button("ghost", "icon-sm")], ["part.footer-close", code.button("outline", "default")]] as const).map(([part, classes]) => {
    const a = alone([...classes])
    const differing = BUTTON_PROPERTIES.filter((p) => json(m, `${part}|${p}`) !== json(a, `part.x|${p}`))
    return { scenario: "close button equals Button", part, status: differing.length ? "mismatch" : "match", ...(differing.length ? { differing } : {}) }
  })
  return { coverage: "representative", values }
}

export function dialogCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: DialogCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a) => tree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream dialog.tsx with button.tsx) of the backdrop, the popup and its optional header, title, description, footer and close buttons, as a composed tree that keeps the portal boundary, over every modal setting, open and closing, every presence of the optional parts, in both color modes and directions. The close buttons are Button-owned (equality scenarios). Opening, focus management, inertness, scroll locking, dismissal and geometry are Base UI runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Viewport narrower than the sm breakpoint: sm:max-w-sm and the footer's sm:flex-row do not apply.", "Base UI 1.9.0 popup and backdrop attributes; the declarations match 1.6.0 (DSC-006, OI-011)."],
    deferred: [
      { context: "modal behavior", note: "Opening, initial and final focus, focus trapping, inertness, scroll locking, Escape and outside dismissal, and disablePointerDismissal are Base UI runtime (Step 7)." },
      { context: "geometry", note: "Centering (fixed top-1/2 left-1/2 and translate), the maximum width and the backdrop blur are layout and effects, not compared." },
    ],
    notes: ["The footer bleeds to the popup's edges with negative margins (-mx-4 -mb-4); margins are outside the property vocabulary.", "The title sets its own color (text-dialog-title), equal to the popup's foreground in both modes.", "Enter and exit animations are declarations, not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.footer-close"] },
    representative: dialogScenarios(code),
  }, options)
}

const TEXT_PROPERTIES = new Set(["font-size", "foreground-color", "line-height"])

export const dialogFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "content", noStates: "closed" },
  // The popup's own text is its body (the children slot), not the header's title; the footer's
  // items are laid out by its children slot.
  observe: (o, part, property) => {
    const sample = part === "part.popup" && TEXT_PROPERTIES.has(property) ? findLayer(o.layers.get(part), "children") : part === "part.footer" && property === "gap" ? findLayer(o.layers.get(part), "children") : undefined
    return figmaValue(withLayer(o, part, sample), part, property, { framePadding: true, ringFromStroke: ["part.popup"] })
  },
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

const SET_PARTS: Record<string, readonly string[]> = { Dialog: ["part.popup"], DialogHeader: ["part.header"], DialogFooter: ["part.footer"], DialogTitle: ["part.title"], DialogDescription: ["part.description"] }

export const dialogFigmaReport = (input: ComponentInputs) => figmaParityReport(input, dialogFigmaAdapter)
