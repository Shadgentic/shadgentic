// Aspect Ratio parity adapters: the pinned upstream aspect-ratio.tsx (a static class list and an
// inline --ratio custom property) and the read-only Figma AspectRatio set. The ratio is a
// continuous number, so it cannot be enumerated: no token binds it, and both platforms are
// checked on representative values, reported as such. Computed sizes, sizing against the
// container and responsive behavior are runtime layout (Step 7).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode } from "../code/component-code.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const ASPECT_RATIO_SOURCE = "apps/website/src/components/ui/aspect-ratio.tsx"
/** The Figma presets and values outside them: the ratio is not restricted to the presets. */
export const REPRESENTATIVE_RATIOS: readonly { label: string; value: number }[] = [
  { label: "16 / 9", value: 16 / 9 },
  { label: "1 / 1", value: 1 },
  { label: "9 / 16", value: 9 / 16 },
  { label: "4 / 3", value: 4 / 3 },
  { label: "3 / 2", value: 3 / 2 },
  { label: "2.35", value: 2.35 },
  { label: "1 / 3", value: 1 / 3 },
]

export async function loadAspectRatioCode(repo: string): Promise<ComponentCode & { classes: string[] }> {
  const classes = staticClasses(readFileSync(join(repo, ASPECT_RATIO_SOURCE), "utf8"), ASPECT_RATIO_SOURCE)
  return { ...(await componentCode(repo, [classes])), classes }
}

/** The computed aspect-ratio of the container for one ratio prop value (style={{ "--ratio": ratio }}). */
export function codeAspectRatio(code: ComponentCode & { classes: string[] }, ratio: number, state: CodeState = { dark: false, dir: "ltr" } as CodeState) {
  const v = code.elements({ part: "part.root", tag: "div", classes: code.classes, attrs: { "data-slot": "aspect-ratio" }, style: { "--ratio": String(ratio) } }, state).get("part.root|aspect-ratio")
  return v?.value?.kind === "number" ? v.value.n : undefined
}

export function aspectRatioCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComponentCode & { classes: string[] }, options: { memoize?: boolean } = {}) {
  const values = REPRESENTATIVE_RATIOS.map((r) => {
    const computed = codeAspectRatio(code, r.value)
    return { ratio: r.label, value: r.value, computed: computed ?? null, status: computed === undefined ? "unverified" : computed === r.value ? "match" : "mismatch" }
  })
  return codeParityReport(input, code, { properties: [], labels: { noParts: "container", noStates: "rest" }, classes: () => code.classes, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream aspect-ratio.tsx). The ratio is checked on representative values, not enumerated. Not browser-rendered layout and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "The ratio prop reaches the container as the inline --ratio custom property."],
    deferred: [{ context: "computed dimensions", note: "Width, height, sizing against the container and responsive behavior are runtime layout (Step 7)." }],
    notes: ["No canonical token applies: the ratio is consumer-controlled. position: relative is layout, not a canonical property."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: { property: "aspect-ratio", coverage: "representative", values },
  }, options)
}

export const aspectRatioFigmaAdapter: FigmaParityAdapter = {
  properties: [],
  unsupported: {},
  labels: { noParts: "container", noStates: "rest" },
  observe: () => undefined,
  applicability: () => "compare",
}

/**
 * Figma presets as geometry: the frame's width over height against the preset's ratio. A frame
 * drawn on whole pixels is "pixel-rounded" when the exact height is within one pixel.
 */
export function aspectRatioFigmaReport(input: ComponentInputs) {
  const report = figmaParityReport(input, aspectRatioFigmaAdapter)
  const entry = input.sets[0]!.entry
  const pairs = new Map(((entry.properties as Record<string, any>[]).find((p) => p.target.prop === "prop.ratio")!.values as Record<string, any>[]).map((v) => [v.platform[0] as string, v.canonical[0] as number]))
  const values = (input.sets[0]!.snapshot.variants as Record<string, any>[]).map((v) => {
    const ratio = pairs.get(v.props.ratio)!
    const { width, height } = v.root
    const exact = width / ratio
    return { ratio: v.props.ratio, value: ratio, width, height, status: Math.abs(width / height - ratio) < 1e-9 ? "match" : Math.abs(height - exact) < 1 ? "pixel-rounded" : "mismatch", ...(Math.abs(width / height - ratio) < 1e-9 ? {} : { exactHeight: exact }) }
  })
  return { ...report, representative: { property: "aspect-ratio", coverage: "presets", values, notes: ["The placeholder fill and radius are sample content (prop.children not represented)."] } }
}
