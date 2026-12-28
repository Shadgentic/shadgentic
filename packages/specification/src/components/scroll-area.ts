// Scroll Area parity adapters: the pinned upstream scroll-area.tsx (Base UI ScrollArea: Root,
// Viewport, a ScrollBar with its Thumb, Corner) and the read-only Figma ScrollBar set. Base UI
// mounts a scrollbar while its axis overflows and sizes and positions the thumb at runtime: the
// composed tree evaluates the declared styles of a mounted scrollbar for each orientation. Scroll
// position, overflow and thumb geometry are runtime (Step 7); no scrolling is recreated here.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const SCROLL_AREA_SOURCE = "apps/website/src/components/ui/scroll-area.tsx"

const PROPERTIES: [string, string][] = [
  ["part.viewport", "ring-width"], ["part.viewport", "ring-color"],
  ["part.scrollbar", "padding-block"], ["part.scrollbar", "padding-inline-start"], ["part.scrollbar", "padding-inline-end"],
  ["part.scrollbar", "width"], ["part.scrollbar", "height"],
  ["part.thumb", "background-color"], ["part.thumb", "radius"],
]

export type ScrollAreaCode = ComponentCode & { root: string[]; viewport: string[]; scrollbar: string[]; thumb: string[] }

export async function loadScrollAreaCode(repo: string): Promise<ScrollAreaCode> {
  const text = readFileSync(join(repo, SCROLL_AREA_SOURCE), "utf8")
  const literal = (re: RegExp, what: string) => {
    const m = re.exec(text)?.[1]
    if (!m) throw new Error(`${SCROLL_AREA_SOURCE}: no ${what} class list.`)
    return m.split(/\s+/).filter(Boolean)
  }
  const root = slotLiterals(text, SCROLL_AREA_SOURCE, "scroll-area")
  const viewport = literal(/data-slot="scroll-area-viewport"\s*className="([^"]+)"/, "viewport")
  const scrollbar = slotLiterals(text, SCROLL_AREA_SOURCE, "scroll-area-scrollbar")
  const thumb = literal(/data-slot="scroll-area-thumb"\s*className="([^"]+)"/, "thumb")
  const code = await componentCode(repo, [root, viewport, scrollbar, thumb], undefined, { composition: true })
  return { ...code, root, viewport, scrollbar, thumb }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

/** The root, the viewport and, while mounted, one scrollbar of the orientation with its thumb. */
export function scrollAreaTree(code: ScrollAreaCode, a: CanonicalAssignment): ElementSpec {
  const orientation = a.props.get("prop.orientation")!
  const scrollbar: ElementSpec[] = flag(a, "part:part.scrollbar")
    ? [{ part: "part.scrollbar", tag: "div", classes: code.scrollbar, attrs: { "data-slot": "scroll-area-scrollbar", "data-orientation": orientation }, children: flag(a, "part:part.thumb") ? [{ part: "part.thumb", tag: "div", classes: code.thumb, attrs: { "data-slot": "scroll-area-thumb", "data-orientation": orientation } }] : [] }]
    : []
  return {
    part: "part.root",
    tag: "div",
    classes: code.root,
    attrs: { "data-slot": "scroll-area", role: "presentation" },
    children: [{ part: "part.viewport", tag: "div", classes: code.viewport, attrs: { "data-slot": "scroll-area-viewport", tabindex: "-1" }, ...(flag(a, "state:state.focus-visible") ? { focused: true } : {}) }, ...scrollbar],
  }
}

/** Scrollbar values exist while it is mounted; the thumb with its scrollbar; width and height by orientation. */
const applies = (a: CanonicalAssignment, part: string, property?: string) => {
  if (part === "part.scrollbar") return flag(a, "part:part.scrollbar") && !(property === "width" && a.props.get("prop.orientation") === "horizontal") && !(property === "height" && a.props.get("prop.orientation") === "vertical")
  if (part === "part.thumb") return flag(a, "part:part.scrollbar") && flag(a, "part:part.thumb")
  return true
}

export function scrollAreaCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ScrollAreaCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "viewport", noStates: "rest" }, classes: () => [], tree: (a) => scrollAreaTree(code, a), applies, expectedFlags: ["dark", "focusVisible"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream scroll-area.tsx) of the root, the viewport and a mounted scrollbar with its thumb for each orientation, over the presence of the scrollbar and thumb and viewport focus, as a composed tree. Not scrolling, overflow detection or thumb geometry (Base UI runtime) and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 (installed; OI-011): scrollbars and thumbs are mounted only while their axis overflows (the server render has none); data-orientation is set on the scrollbar.", "The vertical scrollbar's length (h-full) and the horizontal one's are layout."],
    deferred: [{ context: "scrolling", note: "Overflow detection, scroll position, thumb size and position, dragging, wheel and touch scrolling, keyboard scrolling and the scrollbar's side in right-to-left documents are Base UI runtime behavior (Step 7)." }],
    notes: ["The thumb's rounded-full is an infinite radius (OI-013).", "The scrollbar's border-l (vertical) and border-t (horizontal) are one-sided transparent spacers: a per-side border color is not a canonical property and is not compared (DSC); touch-none and select-none are behavior."],
    // Base UI's corner has no part attribute (code binding).
    expectedScope: { fixedContexts: [], assumedPresent: ["part.corner"] },
  }, options)
}

export const scrollAreaFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "viewport", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true }),
  applicability: (o, part, property) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part, property) ? "compare" : "skip"),
}

/** The parts each bound Figma set draws (the ScrollArea set is not captured: mixed text styles in its example content). */
const SET_PARTS: Record<string, readonly string[]> = { ScrollBar: ["part.scrollbar", "part.thumb"] }

export const scrollAreaFigmaReport = (input: ComponentInputs) => figmaParityReport(input, scrollAreaFigmaAdapter)
