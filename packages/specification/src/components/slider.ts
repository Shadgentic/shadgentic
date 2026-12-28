// Slider parity adapters: the pinned upstream slider.tsx (Base UI Slider root, control, track,
// indicator and thumbs; static class lists) and the read-only Figma Slider, SliderThumb and
// SliderTrack sets. Each assignment evaluates a representative two-thumb slider (upstream's
// [min, max] default) with the first thumb as the evaluated thumb; one- and three-thumb sliders
// are checked as rendered markup in the website tests. Range and thumb positions are inline
// styles Base UI computes from the value and are not evaluated here.

import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { slotClasses } from "./choice-control.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const SLIDER_SOURCE = "apps/website/src/components/ui/slider.tsx"
const PROPERTIES: [string, string][] = [
  ["part.control", "opacity"],
  ["part.control", "min-height"],
  ...["height", "width", "background-color", "radius"].map((p) => ["part.track", p] as [string, string]),
  ["part.range", "background-color"],
  ...["width", "height", "background-color", "border-color", "border-width", "radius", "ring-width", "ring-color", "opacity"].map((p) => ["part.thumb", p] as [string, string]),
]

export type SliderCode = ComponentCode & { root: string[]; control: string[]; track: string[]; range: string[]; thumb: string[] }

export async function loadSliderCode(repo: string): Promise<SliderCode> {
  const source = (await import("node:fs")).readFileSync(`${repo}/${SLIDER_SOURCE}`, "utf8")
  // The control has no data-slot: its class list is the SliderPrimitive.Control className.
  const control = /<SliderPrimitive\.Control className="([^"]+)"/.exec(source)![1]!.split(/\s+/)
  const root = /cn\("([^"]+)", className\)/.exec(source)![1]!.split(/\s+/)
  const [track, range, thumb] = ["slider-track", "slider-range", "slider-thumb"].map((s) => slotClasses(repo, SLIDER_SOURCE, s))
  return { ...(await componentCode(repo, [root, control, track, range, thumb])), root, control, track, range, thumb }
}

export function sliderTree(code: SliderCode, a: CanonicalAssignment): ElementSpec {
  const orientation = a.props.get("prop.orientation")!
  const disabled = a.variables.get("prop:prop.disabled") === true
  // Base UI renders data-orientation (and data-disabled) on every part.
  const attrs = { "data-orientation": orientation, ...(disabled ? { "data-disabled": "" } : {}) }
  const thumb = (evaluated: boolean): ElementSpec => ({ ...(evaluated ? { part: "part.thumb" } : {}), tag: "div", classes: code.thumb, attrs: { "data-slot": "slider-thumb", ...attrs } })
  return {
    part: "part.root", tag: "div", classes: code.root, attrs: { "data-slot": "slider", ...attrs },
    children: [{ part: "part.control", tag: "div", classes: code.control, attrs, children: [
      { part: "part.track", tag: "div", classes: code.track, attrs: { "data-slot": "slider-track", ...attrs }, children: [{ part: "part.range", tag: "div", classes: code.range, attrs: { "data-slot": "slider-range", ...attrs } }] },
      thumb(true), thumb(false),
    ] }],
  }
}

const ORIENTATION = "prop:prop.orientation"
const applies = (a: CanonicalAssignment, part: string, property: string) => {
  const vertical = a.props.get("prop.orientation") === "vertical"
  if (part === "part.track") return property === "height" ? !vertical : property === "width" ? vertical : true
  if (part === "part.control" && property === "min-height") return vertical
  return true
}

export function sliderCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: SliderCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "slider", noStates: "rest" }, classes: () => [], tree: (a) => sliderTree(code, a), applies, extraFlags: [[ORIENTATION, "horizontal", "horizontal"], [ORIENTATION, "vertical", "vertical"]], expectedFlags: ["dark", "focusVisible", "horizontal", "hover", "pressed", "vertical"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream slider.tsx): a representative two-thumb slider over both orientations and every combination of thumb hover, focus, press and disabled. Values, bounds, step and thumb positions are not enumerated. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011): data-orientation and data-disabled on every part; thumbs are divs (never :disabled).", "Interaction states apply to the evaluated thumb."],
    deferred: [
      { context: "values and geometry", note: "Range and thumb positions are inline styles Base UI computes from value, min and max; rendered geometry, direction and pointer behavior are Step 7." },
      { context: "keyboard and announcement", note: "Keyboard stepping and value announcement are Base UI runtime behavior (Step 7)." },
    ],
    notes: ["The thumb's hit area (::after inset), transitions and touch-action are layout or behavior.", "Thumb count follows the value: one thumb per array element, two ([min, max]) for a number or no value; checked as rendered markup in the website tests."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

const SET_PARTS: Record<string, readonly string[]> = { Slider: ["part.track"], SliderThumb: ["part.thumb"], SliderTrack: ["part.track", "part.range"] }

export const sliderFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "slider", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { width: () => true, height: () => true }),
  applicability: (o, part, property) => (!SET_PARTS[o.set]?.includes(part) || !applies(o.assignment, part, property) ? "skip" : "compare"),
}

export const sliderFigmaReport = (input: ComponentInputs) => figmaParityReport(input, sliderFigmaAdapter)
