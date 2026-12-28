// Spinner parity adapters: the pinned upstream spinner.tsx (lucide Loader2Icon with a static class
// list, role status and aria-label Loading) and the read-only Figma Spinner set. There is no size
// prop: Figma's size options other than 16 are platform-only (consumer className sizing, DSC-011).
// The animation is compared as its static configuration only.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode } from "../code/component-code.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"
import { ANIMATION_UNSUPPORTED } from "./skeleton.ts"

export const SPINNER_SOURCE = "apps/website/src/components/ui/spinner.tsx"
const PROPERTIES: [string, string][] = [["part.root", "foreground-color"], ["part.root", "width"], ["part.root", "height"], ["part.root", "animation-name"]]

export async function loadSpinnerCode(repo: string): Promise<ComponentCode & { classes: string[] }> {
  const classes = staticClasses(readFileSync(join(repo, SPINNER_SOURCE), "utf8"), SPINNER_SOURCE)
  return { ...(await componentCode(repo, [classes])), classes }
}

export function spinnerCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComponentCode & { classes: string[] }, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "icon", noStates: "rest" }, classes: () => code.classes, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream spinner.tsx). Not browser-rendered conformance, not animation behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "The svg stroke is currentColor (lucide default), so the color follows the surrounding text.", "animate-spin resolves to the Tailwind theme's spin keyframes (1s linear infinite); only the keyframes name is canonical."],
    deferred: [],
    notes: ["Size is consumer className styling (DSC-011); only the default size-4 is compared. No reduced-motion rule exists in the pinned source (DSC-019)."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

export const spinnerFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: { "animation-name": ANIMATION_UNSUPPORTED },
  labels: { noParts: "icon", noStates: "rest" },
  // The variant frame wraps the icon instance, which the anatomy maps to part.root.
  observe: (o, part, property) => figmaValue(o, part, property, { width: () => true, contentIcon: "part.root" }),
  applicability: () => "compare",
}

export const spinnerFigmaReport = (input: ComponentInputs) => figmaParityReport(input, spinnerFigmaAdapter)
