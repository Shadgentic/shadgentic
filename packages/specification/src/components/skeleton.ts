// Skeleton parity adapters: the pinned upstream skeleton.tsx (a div with a static class list) and
// the read-only Figma Skeleton set. Width and height are the consumer's and are not compared; the
// animation is compared as its static configuration only (keyframes name), never as runtime motion.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode } from "../code/component-code.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const SKELETON_SOURCE = "apps/website/src/components/ui/skeleton.tsx"
const PROPERTIES: [string, string][] = [["part.root", "background-color"], ["part.root", "radius"], ["part.root", "animation-name"]]
export const ANIMATION_UNSUPPORTED = "Figma components are static: no animation. Whether the animation runs, and reduced motion, are runtime behavior (Step 7)."

export async function loadSkeletonCode(repo: string): Promise<ComponentCode & { classes: string[] }> {
  const classes = staticClasses(readFileSync(join(repo, SKELETON_SOURCE), "utf8"), SKELETON_SOURCE)
  return { ...(await componentCode(repo, [classes])), classes }
}

export function skeletonCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComponentCode & { classes: string[] }, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "block", noStates: "rest" }, classes: () => code.classes, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream skeleton.tsx). Not browser-rendered conformance, not animation behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "animate-pulse resolves to the Tailwind theme's pulse keyframes (2s cubic-bezier(0.4, 0, 0.6, 1) infinite); only the keyframes name is canonical."],
    deferred: [],
    notes: ["Width and height are consumer-controlled and not compared. No reduced-motion rule exists in the pinned source (DSC-019)."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

export const skeletonFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: { "animation-name": ANIMATION_UNSUPPORTED },
  labels: { noParts: "block", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property),
  applicability: () => "compare",
}

export const skeletonFigmaReport = (input: ComponentInputs) => figmaParityReport(input, skeletonFigmaAdapter)
