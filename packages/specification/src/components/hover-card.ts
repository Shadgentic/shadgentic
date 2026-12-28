// Hover Card parity adapters: the pinned upstream hover-card.tsx (Base UI Preview Card: Root,
// Trigger, Portal, Positioner, Popup) and the read-only Figma Hover Card sets. The popup holds
// consumer content. Delays, dismissal and positioning are Base UI runtime.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { overlayAttrs, overlayTree, placementOf, SIDES, type OverlayPlacement } from "./overlay.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const HOVER_CARD_SOURCE = "apps/website/src/components/ui/hover-card.tsx"

const PROPERTIES: [string, string][] = [
  ["part.popup", "background-color"], ["part.popup", "foreground-color"], ["part.popup", "radius"],
  ["part.popup", "padding-inline-start"], ["part.popup", "padding-inline-end"], ["part.popup", "padding-block"],
  ["part.popup", "width"], ["part.popup", "font-size"], ["part.popup", "ring-width"], ["part.popup", "ring-color"],
]

export type HoverCardCode = ComponentCode & { positioner: string[]; popup: string[] }

export async function loadHoverCardCode(repo: string): Promise<HoverCardCode> {
  const text = readFileSync(join(repo, HOVER_CARD_SOURCE), "utf8")
  const positioner = /<PreviewCardPrimitive\.Positioner[\s\S]*?className="([^"]+)"/.exec(text)?.[1]?.split(/\s+/)
  if (!positioner) throw new Error(`${HOVER_CARD_SOURCE}: no positioner class list.`)
  const popup = slotLiterals(text, HOVER_CARD_SOURCE, "hover-card-content")
  const code = await componentCode(repo, [positioner, popup], undefined, { composition: true })
  return { ...code, positioner, popup }
}

/** body > [trigger link, portal > positioner > popup]. */
export function hoverCardTree(code: HoverCardCode, p: OverlayPlacement): ElementSpec {
  const popup: ElementSpec = { part: "part.popup", tag: "div", classes: code.popup, attrs: { "data-slot": "hover-card-content", ...overlayAttrs(p) }, children: [{ tag: "p", classes: [] }] }
  return overlayTree({ part: "part.trigger", tag: "a", classes: [], attrs: { href: "#", "data-slot": "hover-card-trigger", ...(p.open ? { "data-popup-open": "" } : {}) } }, code.positioner, popup, p)
}

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/** Representative scenario: every compared value is the same for every resolved side. */
export function hoverCardScenarios(code: HoverCardCode) {
  const of = (side: string) => code.elements(hoverCardTree(code, { open: true, side, align: "center" }), { dark: false, dir: "ltr" } as CodeState)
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

export function hoverCardCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: HoverCardCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a) => hoverCardTree(code, placementOf(a as CanonicalAssignment)), expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream hover-card.tsx) of the popup as a composed tree that keeps the portal boundary, over every requested side and alignment, open and closing, in both color modes and directions. Placement uses the requested side as the resolved one; a scenario shows that no compared value depends on the resolved side. Delays, dismissal, collision avoidance and geometry are Base UI runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 popup attributes (Preview Card); the declarations match 1.6.0 (DSC-006, OI-011).", "The resolved side equals the requested side unless a scenario says otherwise."],
    deferred: [
      { context: "opening and delays", note: "Pointer and focus opening, the open and close delays, touch behavior and dismissal are Base UI runtime (Step 7)." },
      { context: "positioning", note: "Side, alignment, offsets, collision avoidance and transform origin are runtime geometry (Step 7)." },
    ],
    notes: ["shadow-md is outside the property vocabulary and not compared.", "The component tokens hover-card.border and border-width describe a border; the code draws a ring (DSC-104).", "Enter and exit animations are declarations, not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: hoverCardScenarios(code),
  }, options)
}

export const hoverCardFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "content", noStates: "closed" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, ringFromStroke: ["part.popup"], width: () => true }),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

const SET_PARTS: Record<string, readonly string[]> = { HoverCardContent: ["part.popup"] }

export const hoverCardFigmaReport = (input: ComponentInputs) => figmaParityReport(input, hoverCardFigmaAdapter)
