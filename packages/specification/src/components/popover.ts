// Popover parity adapters: the pinned upstream popover.tsx (Base UI Popover: Root, Trigger, Portal,
// Positioner, Popup; Title and Description) and the read-only Figma Popover sets. The popup holds
// consumer content; PopoverHeader, PopoverTitle and PopoverDescription are optional structure.
// Opening, focus management, dismissal and positioning are Base UI runtime.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { overlayAttrs, overlayTree, placementOf, SIDES, type OverlayPlacement } from "./overlay.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const POPOVER_SOURCE = "apps/website/src/components/ui/popover.tsx"

const PROPERTIES: [string, string][] = [
  ["part.popup", "background-color"], ["part.popup", "foreground-color"], ["part.popup", "radius"],
  ["part.popup", "padding-inline-start"], ["part.popup", "padding-inline-end"], ["part.popup", "padding-block"],
  ["part.popup", "gap"], ["part.popup", "width"], ["part.popup", "font-size"], ["part.popup", "ring-width"], ["part.popup", "ring-color"],
  ["part.header", "gap"], ["part.header", "font-size"],
  ["part.title", "font-weight"], ["part.title", "foreground-color"],
  ["part.description", "foreground-color"],
]

export type PopoverCode = ComponentCode & { positioner: string[]; popup: string[]; header: string[]; title: string[]; description: string[] }

export async function loadPopoverCode(repo: string): Promise<PopoverCode> {
  const text = readFileSync(join(repo, POPOVER_SOURCE), "utf8")
  const positioner = /<PopoverPrimitive\.Positioner[\s\S]*?className="([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  if (!positioner) throw new Error(`${POPOVER_SOURCE}: no positioner class list.`)
  const [popup, header, title, description] = ["popover-content", "popover-header", "popover-title", "popover-description"].map((s) => slotLiterals(text, POPOVER_SOURCE, s))
  const code = await componentCode(repo, [positioner, popup!, header!, title!, description!], undefined, { composition: true })
  return { ...code, positioner, popup: popup!, header: header!, title: title!, description: description! }
}

export interface PopoverShape extends OverlayPlacement {
  header?: boolean
  title?: boolean
  description?: boolean
}

/** body > [trigger, portal > positioner > popup > header? > (title?, description?)]. */
export function popoverTree(code: PopoverCode, s: PopoverShape): ElementSpec {
  const heading: ElementSpec[] = [
    ...(s.title ? [{ part: "part.title", tag: "h2", classes: code.title, attrs: { "data-slot": "popover-title" } }] : []),
    ...(s.description ? [{ part: "part.description", tag: "p", classes: code.description, attrs: { "data-slot": "popover-description" } }] : []),
  ]
  const popup: ElementSpec = {
    part: "part.popup",
    tag: "div",
    classes: code.popup,
    attrs: { "data-slot": "popover-content", role: "dialog", tabindex: "-1", ...overlayAttrs(s) },
    children: s.header ? [{ part: "part.header", tag: "div", classes: code.header, attrs: { "data-slot": "popover-header" }, children: heading }] : heading,
  }
  return overlayTree({ part: "part.trigger", tag: "button", classes: [], attrs: { type: "button", "data-slot": "popover-trigger", "aria-haspopup": "dialog", "aria-expanded": String(s.open), ...(s.open ? { "data-popup-open": "" } : {}) } }, code.positioner, popup, s)
}

const flag = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) === true
const tree = (code: PopoverCode, a: CanonicalAssignment) => popoverTree(code, { ...placementOf(a), header: flag(a, "part.header"), title: flag(a, "part.title"), description: flag(a, "part.description") })
const applies = (a: CanonicalAssignment, part: string) => part === "part.popup" || part === "part.trigger" || flag(a, part)

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/** Representative scenario: every compared value is the same for every resolved side. */
export function popoverScenarios(code: PopoverCode) {
  const of = (side: string) => code.elements(popoverTree(code, { open: true, side, align: "center", header: true, title: true, description: true }), { dark: false, dir: "ltr" } as CodeState)
  const reference = of("bottom")
  return {
    coverage: "representative",
    values: SIDES.map((side) => {
      const m = of(side)
      const differing = PROPERTIES.map(([part, property]) => `${part}|${property}`).filter((k) => json(m, k) !== json(reference, k))
      return { scenario: "resolved side", side, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) }
    }),
  }
}

export function popoverCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: PopoverCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a) => tree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream popover.tsx) of the popup and its optional header, title and description, as a composed tree that keeps the portal boundary, over every requested side and alignment, modal setting, open and closing, every presence of the heading parts, in both color modes and directions. Placement uses the requested side as the resolved one; a scenario shows that no compared value depends on the resolved side. Opening, focus management, dismissal, collision avoidance and geometry are Base UI runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 popup attributes; the declarations match 1.6.0 (DSC-006, OI-011).", "The resolved side equals the requested side unless a scenario says otherwise."],
    deferred: [
      { context: "opening and focus", note: "Click and hover opening, modal focus trapping, initial and final focus, Escape and outside dismissal are Base UI runtime (Step 7)." },
      { context: "positioning", note: "Side, alignment, offsets, collision avoidance and transform origin are runtime geometry (Step 7)." },
    ],
    notes: ["shadow-md is outside the property vocabulary and not compared.", "The title sets its own color (text-popover-title), equal to the popup's foreground in both modes.", "Enter and exit animations are declarations, not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: popoverScenarios(code),
  }, options)
}

export const popoverFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "content", noStates: "closed" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, ringFromStroke: ["part.popup"], width: () => true }),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

const SET_PARTS: Record<string, readonly string[]> = {
  PopoverContent: ["part.popup"],
  PopoverHeader: ["part.header"],
  PopoverTitle: ["part.title"],
  PopoverDescription: ["part.description"],
}

export const popoverFigmaReport = (input: ComponentInputs) => figmaParityReport(input, popoverFigmaAdapter)
