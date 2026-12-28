// Tooltip parity adapters: the pinned upstream tooltip.tsx (Base UI Tooltip: Provider, Root,
// Trigger, Portal, Positioner, Popup, Arrow) and the read-only Figma Tooltip sets. The popup may hold
// a Kbd (the Kbd component, kbd.tsx): Tooltip narrows its end padding (has-data-[slot=kbd]:pr-1.5)
// and rounds it (**:data-[slot=kbd]:rounded-sm); the Kbd's own tooltip colors are Kbd's contract
// (its tooltip-content context). Delays, opening, dismissal and positioning are Base UI runtime.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import type { Observation } from "../parity/figma/observations.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { overlayAttrs, overlayTree, placementOf, SIDES, type OverlayPlacement } from "./overlay.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const TOOLTIP_SOURCE = "apps/website/src/components/ui/tooltip.tsx"
const KBD_SOURCE = "apps/website/src/components/ui/kbd.tsx"
/** Upstream sources the Tooltip evidence reads besides tooltip.tsx (its cache key). */
export const TOOLTIP_SOURCES = [KBD_SOURCE]

const PROPERTIES: [string, string][] = [
  ["part.popup", "background-color"], ["part.popup", "foreground-color"], ["part.popup", "radius"],
  ["part.popup", "padding-inline-start"], ["part.popup", "padding-inline-end"], ["part.popup", "padding-block"],
  ["part.popup", "gap"], ["part.popup", "font-size"], ["part.popup", "line-height"],
  ["part.arrow", "background-color"], ["part.arrow", "width"], ["part.arrow", "height"], ["part.arrow", "radius"],
  ["part.kbd", "radius"],
]

export type TooltipCode = ComponentCode & { positioner: string[]; popup: string[]; arrow: string[]; kbd: string[] }

export async function loadTooltipCode(repo: string): Promise<TooltipCode> {
  const text = readFileSync(join(repo, TOOLTIP_SOURCE), "utf8")
  const split = (s: string | undefined, what: string) => {
    if (!s) throw new Error(`${TOOLTIP_SOURCE}: no ${what} class list.`)
    return s.split(/\s+/).filter(Boolean)
  }
  const positioner = split(/<TooltipPrimitive\.Positioner[\s\S]*?className="([^"]+)"/.exec(text)?.[1], "positioner")
  const arrow = split(/<TooltipPrimitive\.Arrow className="([^"]+)"/.exec(text)?.[1], "arrow")
  const popup = slotLiterals(text, TOOLTIP_SOURCE, "tooltip-content")
  const kbd = slotLiterals(readFileSync(join(repo, KBD_SOURCE), "utf8"), KBD_SOURCE, "kbd")
  const code = await componentCode(repo, [positioner, popup, arrow, kbd], undefined, { composition: true })
  return { ...code, positioner, popup, arrow, kbd }
}

/** body > [trigger, portal > positioner > popup > (label, kbd?, arrow)]. */
export function tooltipTree(code: TooltipCode, p: OverlayPlacement, kbd: boolean): ElementSpec {
  const state = overlayAttrs(p)
  const popup: ElementSpec = {
    part: "part.popup",
    tag: "div",
    classes: code.popup,
    attrs: { "data-slot": "tooltip-content", role: "tooltip", ...state },
    children: [
      { tag: "span", classes: [] },
      ...(kbd ? [{ part: "part.kbd", tag: "kbd", classes: code.kbd, attrs: { "data-slot": "kbd" } }] : []),
      { part: "part.arrow", tag: "div", classes: code.arrow, attrs: { "aria-hidden": "true", ...state } },
    ],
  }
  return overlayTree({ part: "part.trigger", tag: "button", classes: [], attrs: { type: "button", "data-slot": "tooltip-trigger", ...(p.open ? { "data-popup-open": "" } : {}) } }, code.positioner, popup, p)
}

const tree = (code: TooltipCode, a: CanonicalAssignment) => tooltipTree(code, placementOf(a), a.variables.get("part:part.kbd") === true)
const applies = (a: CanonicalAssignment, part: string) => part !== "part.kbd" || a.variables.get("part:part.kbd") === true

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/**
 * Representative scenarios: every compared value is the same for every resolved side (runtime
 * collision avoidance can flip the requested side), and the end padding with a Kbd in both
 * directions (pr-1.5 is physical).
 */
export function tooltipScenarios(code: TooltipCode) {
  const values: Record<string, unknown>[] = []
  const of = (side: string, kbd: boolean, dir: "ltr" | "rtl") => code.elements(tooltipTree(code, { open: true, side, align: "center" }, kbd), { dark: false, dir } as CodeState)
  const reference = of("top", true, "ltr")
  for (const side of SIDES) {
    const m = of(side, true, "ltr")
    const differing = PROPERTIES.map(([part, property]) => `${part}|${property}`).filter((k) => json(m, k) !== json(reference, k))
    values.push({ scenario: "resolved side", side, status: differing.length ? "differs" : "same", ...(differing.length ? { differing } : {}) })
  }
  for (const dir of ["ltr", "rtl"] as const)
    for (const kbd of [false, true]) {
      const m = of("top", kbd, dir)
      values.push({ scenario: "end padding with a Kbd", dir, kbd, status: "recorded", inlineStart: json(m, "part.popup|padding-inline-start"), inlineEnd: json(m, "part.popup|padding-inline-end") })
    }
  return { coverage: "representative", values }
}

export function tooltipCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: TooltipCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "label", noStates: "closed" }, classes: () => [], tree: (a) => tree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream tooltip.tsx with kbd.tsx) of the popup, its arrow and a Kbd inside it, as a composed tree that keeps the portal boundary (the popup is not a descendant of the trigger), over every requested side and alignment, open and closing, with and without a Kbd, in both color modes and directions. Placement uses the requested side as the resolved one; a scenario shows that no compared value depends on the resolved side. Delays, opening, dismissal, focus, collision avoidance and geometry are Base UI runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 popup attributes (data-open or data-closed, data-side, data-align); the declarations match 1.6.0 (DSC-006, OI-011).", "The resolved side equals the requested side unless a scenario says otherwise."],
    deferred: [
      { context: "opening and delays", note: "Hover and focus opening, provider delays and the instant window, closeDelay, closeOnClick and disabled are Base UI runtime (Step 7)." },
      { context: "positioning", note: "Side, alignment, offsets, collision avoidance, the arrow's position and transform origin are runtime geometry (Step 7)." },
    ],
    notes: ["data-[state=delayed-open]:* targets an attribute Base UI does not render (DSC-103).", "pr-1.5 with a Kbd is physical (OI-002).", "Enter and exit animations (animate-in, slide-in-from-*, zoom) are declarations, not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: tooltipScenarios(code),
  }, options)
}

export const tooltipFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "label", noStates: "closed" },
  // The arrow's width is its declared size; the popup's width is a sample (it fits its label).
  // The popup's text is its label's: right-to-left variants order the Kbd layer first.
  observe: (o, part, property) => figmaValue(part === "part.popup" ? labelOnly(o) : o, part, property, { framePadding: true, width: () => part === "part.arrow" }),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) && property !== undefined ? "compare" : "skip"),
}

/** The observation with the popup layer seen without its Kbd (the anatomy's part.kbd layer). */
function labelOnly(o: Observation): Observation {
  const popup = o.layers.get("part.popup")
  const kbd = o.layers.get("part.kbd")
  if (!popup || !kbd || !Array.isArray(popup.children)) return o
  return { ...o, layers: new Map(o.layers).set("part.popup", { ...popup, children: popup.children.filter((c: unknown) => c !== kbd) }) }
}

const SET_PARTS: Record<string, readonly string[]> = { TooltipContent: ["part.popup", "part.arrow", "part.kbd"] }

export const tooltipFigmaReport = (input: ComponentInputs) => figmaParityReport(input, tooltipFigmaAdapter)
