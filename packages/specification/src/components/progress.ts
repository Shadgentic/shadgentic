// Progress parity adapters: the pinned upstream progress.tsx (Base UI Progress root, track,
// indicator, label and value; static class lists) and the read-only Figma Progress, ProgressTrack,
// ProgressLabel and ProgressValue sets. Static styles do not depend on the value: the indicator
// width is an inline style Base UI derives from it, checked as rendered markup in the website
// tests. Figma's value presets are checked as geometry (indicator width over track width).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const PROGRESS_SOURCE = "apps/website/src/components/ui/progress.tsx"
const PROPERTIES: [string, string][] = [
  ["part.root", "gap"],
  ...["font-size", "line-height", "font-weight"].map((p) => ["part.label", p] as [string, string]),
  ...["font-size", "line-height", "foreground-color"].map((p) => ["part.value", p] as [string, string]),
  ...["height", "background-color", "radius"].map((p) => ["part.track", p] as [string, string]),
  ["part.indicator", "background-color"],
]

export type ProgressCode = ComponentCode & Record<"root" | "track" | "indicator" | "label" | "value", string[]>

export async function loadProgressCode(repo: string): Promise<ProgressCode> {
  const text = readFileSync(join(repo, PROGRESS_SOURCE), "utf8")
  // One cn("…", className) per function.
  const fn = (name: string) => {
    const start = text.indexOf(`function ${name}(`)
    const end = text.indexOf("\nfunction ", start + 1)
    return staticClasses(text.slice(start, end < 0 ? undefined : end), `${PROGRESS_SOURCE} ${name}`)
  }
  const [root, track, indicator, label, value] = ["Progress", "ProgressTrack", "ProgressIndicator", "ProgressLabel", "ProgressValue"].map(fn)
  return { ...(await componentCode(repo, [root, track, indicator, label, value])), root, track, indicator, label, value }
}

export function progressTree(code: ProgressCode, a: CanonicalAssignment): ElementSpec {
  const present = (p: string) => a.variables.get(`part:${p}`) === true
  return {
    part: "part.root", tag: "div", classes: code.root, attrs: { "data-slot": "progress", role: "progressbar" },
    children: [
      ...(present("part.label") ? [{ part: "part.label", tag: "span", classes: code.label, attrs: { "data-slot": "progress-label" } }] : []),
      ...(present("part.value") ? [{ part: "part.value", tag: "span", classes: code.value, attrs: { "data-slot": "progress-value" } }] : []),
      { part: "part.track", tag: "div", classes: code.track, attrs: { "data-slot": "progress-track" }, children: [{ part: "part.indicator", tag: "div", classes: code.indicator, attrs: { "data-slot": "progress-indicator" } }] },
    ],
  }
}

const applies = (a: CanonicalAssignment, part: string) => !["part.label", "part.value"].includes(part) || a.variables.get(`part:${part}`) !== false

export function progressCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ProgressCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "bar", noStates: "rest" }, classes: () => [], tree: (a) => progressTree(code, a), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream progress.tsx) over every combination of label and value presence. Static styles do not depend on the value; the value domain is not enumerated. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011)."],
    deferred: [
      { context: "value and geometry", note: "The indicator width (an inline style from the value) is checked as rendered markup; rendered geometry and its transition are Step 7." },
      { context: "announcement", note: "Value announcement and completion feedback are runtime behavior (Step 7)." },
    ],
    notes: ["The indicator's full height, the track's overflow and tabular numbers are layout. Indeterminate (value null) has no styling upstream."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

const SET_PARTS: Record<string, readonly string[]> = { Progress: ["part.root"], ProgressTrack: ["part.track", "part.indicator"], ProgressLabel: ["part.label"], ProgressValue: ["part.value"] }

export const progressFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "bar", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { height: () => true }),
  applicability: (o, part) => (!SET_PARTS[o.set]?.includes(part) || !applies(o.assignment, part) ? "skip" : "compare"),
}

/** Figma stores dimensions as 32-bit floats (41.6 is 41.599998): differences below this are exact. */
const FLOAT32 = 1e-3

/** Figma value presets as geometry: the indicator's width over the track's equals the value (one-pixel rounding reported distinctly). */
export function progressFigmaReport(input: ComponentInputs) {
  const report = figmaParityReport(input, progressFigmaAdapter)
  const set = input.sets.find((s) => s.entry.set.name === "ProgressTrack")!
  const values = (set.snapshot.variants as Record<string, any>[]).filter((v) => v.props.dir === "ltr").map((v) => {
    const value = Number(v.props.value)
    const indicator = (v.children as Record<string, any>[]).find((c) => c.name === "ProgressIndicator")
    const width = indicator?.visible === false ? 0 : (indicator?.width ?? 0)
    const exact = (v.root.width * value) / 100
    return { value, trackWidth: v.root.width, indicatorWidth: width, status: Math.abs(width - exact) < FLOAT32 ? "match" : Math.abs(width - exact) < 1 ? "pixel-rounded" : "mismatch", ...(Math.abs(width - exact) < FLOAT32 ? {} : { exactWidth: exact }) }
  })
  return { ...report, representative: { property: "indicator width", coverage: "presets", values } }
}
