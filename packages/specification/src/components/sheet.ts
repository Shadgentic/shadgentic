// Sheet parity adapters: the pinned upstream sheet.tsx, which wraps Base UI Dialog directly (not
// the Dialog component), and the read-only Figma Sheet sets. The side is physical (data-side top,
// right, bottom or left); the corner close button is the Button component (button.tsx). Opening,
// focus management, inertness, scroll locking and dismissal are Base UI runtime.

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

export const SHEET_SOURCE = "apps/website/src/components/ui/sheet.tsx"
/** Upstream sources the Sheet evidence reads besides sheet.tsx (its cache key). */
export const SHEET_SOURCES = [BUTTON_SOURCE]

const PROPERTIES: [string, string][] = [
  ["part.backdrop", "background-color"],
  ["part.popup", "background-color"], ["part.popup", "foreground-color"], ["part.popup", "font-size"], ["part.popup", "gap"],
  ["part.popup", "border-block-start-width"], ["part.popup", "border-block-end-width"], ["part.popup", "border-color"],
  ["part.header", "padding-inline-start"], ["part.header", "padding-inline-end"], ["part.header", "padding-block"], ["part.header", "gap"],
  ["part.footer", "padding-inline-start"], ["part.footer", "padding-inline-end"], ["part.footer", "padding-block"], ["part.footer", "gap"],
  ["part.title", "font-size"], ["part.title", "font-weight"], ["part.title", "foreground-color"],
  ["part.description", "foreground-color"], ["part.description", "font-size"],
]

type Lists = { backdrop: string[]; popup: string[]; header: string[]; title: string[]; description: string[]; footer: string[] }
export type SheetCode = ComponentCode & Lists & { close: string[] }

export async function loadSheetCode(repo: string): Promise<SheetCode> {
  const text = readFileSync(join(repo, SHEET_SOURCE), "utf8")
  const button = cvaOf(repo, BUTTON_SOURCE, "buttonVariants")
  const s = (slot: string) => slotLiterals(text, SHEET_SOURCE, slot)
  const lists: Lists = { backdrop: s("sheet-overlay"), popup: s("sheet-content"), header: s("sheet-header"), title: s("sheet-title"), description: s("sheet-description"), footer: s("sheet-footer") }
  const corner = /<Button\s+variant="ghost"\s+className="([^"]+)"\s+size="icon-sm"/.exec(text)?.[1]
  if (!corner) throw new Error(`${SHEET_SOURCE}: no close button.`)
  const close = button.cn(button.build({ variant: "ghost", size: "icon-sm" }).join(" "), corner)
  const code = await componentCode(repo, [...Object.values(lists), close], undefined, { composition: true })
  return { ...code, ...lists, close }
}

export interface SheetShape extends ModalContent {
  open: boolean
  side: string
  close?: boolean
}

/** body > [trigger, portal > (backdrop, popup[data-side] > (header, footer, close))]. */
export function sheetTree(code: SheetCode, s: SheetShape): ElementSpec {
  const popup: ElementSpec = {
    part: "part.popup",
    tag: "div",
    classes: code.popup,
    attrs: { "data-slot": "sheet-content", "data-side": s.side, role: "dialog", "aria-modal": "true", ...openAttrs(s.open) },
    children: [...modalContent("sheet", code, s), ...(s.close ? [{ part: "part.close", tag: "button", classes: code.close, attrs: { type: "button", "data-slot": "sheet-close" } }] : [])],
  }
  return modalTree({ part: "part.trigger", tag: "button", classes: [], attrs: { type: "button", "data-slot": "sheet-trigger" } }, [{ part: "part.backdrop", tag: "div", classes: code.backdrop, attrs: { "data-slot": "sheet-overlay", role: "presentation", ...openAttrs(s.open) } }, popup])
}

const flag = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) === true
const tree = (code: SheetCode, a: CanonicalAssignment) => sheetTree(code, { open: a.variables.get("state:state.open") === true, side: a.props.get("prop.side")!, ...contentOf(a), close: flag(a, "part.close") })
/** The popup's block borders exist on the top and bottom sides only (border-t on bottom, border-b on top). */
const applies = (a: CanonicalAssignment, part: string, property?: string) => {
  if (["part.header", "part.title", "part.description", "part.footer"].includes(part)) return flag(a, part)
  const side = a.props.get("prop.side")
  if (property === "border-block-start-width") return side === "bottom"
  if (property === "border-block-end-width") return side === "top"
  return true
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/** Representative scenarios: the border of each side in both directions (the left and right sides use physical inline borders). */
export function sheetScenarios(code: SheetCode) {
  const values: Record<string, unknown>[] = []
  for (const side of ["top", "right", "bottom", "left"])
    for (const dir of ["ltr", "rtl"] as const) {
      const m = code.elements(sheetTree(code, { open: true, side }), { dark: false, dir } as CodeState)
      values.push({ scenario: "border by side", side, dir, status: "recorded", top: json(m, "part.popup|border-top-width"), right: json(m, "part.popup|border-right-width"), bottom: json(m, "part.popup|border-bottom-width"), left: json(m, "part.popup|border-left-width") })
    }
  return { coverage: "representative", values }
}

export function sheetCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: SheetCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a) => tree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream sheet.tsx with button.tsx) of the backdrop, the panel on each side and its optional header, title, description, footer and close button, as a composed tree that keeps the portal boundary, over every modal setting, open and closing, every presence of the optional parts, in both color modes and directions. The left and right borders are physical inline borders, outside the compared properties; a scenario records every side's borders. Opening, focus management, inertness, scroll locking, dismissal and geometry are Base UI runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Viewport narrower than the sm breakpoint: the left and right sides' sm:max-w-sm does not apply.", "Base UI 1.9.0 Dialog (DSC-006, OI-011)."],
    deferred: [
      { context: "modal behavior", note: "Opening, focus trapping, inertness, scroll locking, Escape and outside dismissal are Base UI runtime (Step 7)." },
      { context: "geometry", note: "The panel's edge placement, width (w-3/4), height and the enter and exit translations are layout and transforms, not compared." },
    ],
    notes: ["shadow-lg is outside the property vocabulary and not compared.", "Sides are physical: right stays right in right-to-left documents (OI-002)."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: sheetScenarios(code),
  }, options)
}

const TEXT_PROPERTIES = new Set(["font-size", "foreground-color", "line-height"])

export const sheetFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "content", noStates: "closed" },
  // The popup's own text is its body (the children slot), not the header's title.
  observe: (o, part, property) => figmaValue(withLayer(o, part, part === "part.popup" && TEXT_PROPERTIES.has(property) ? findLayer(o.layers.get(part), "children") : undefined), part, property, { framePadding: true }),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) ? "compare" : "skip"),
}

const SET_PARTS: Record<string, readonly string[]> = { Sheet: ["part.popup"], SheetHeader: ["part.header"], SheetFooter: ["part.footer"], SheetTitle: ["part.title"], SheetDescription: ["part.description"] }

export const sheetFigmaReport = (input: ComponentInputs) => figmaParityReport(input, sheetFigmaAdapter)
