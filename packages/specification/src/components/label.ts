// Label parity adapters: the pinned upstream label.tsx (a native label with a static class list)
// and the read-only Figma Label set. The disabled appearance is external: an enclosing disabled
// group (group-data-[disabled=true]) or a preceding disabled peer (peer-disabled). Figma shows one
// disabled variant for both; the binding maps it to both external states.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode } from "../code/component-code.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const LABEL_SOURCE = "apps/website/src/components/ui/label.tsx"
const PROPERTIES: [string, string][] = ["foreground-color", "font-size", "line-height", "font-weight", "gap", "opacity", "pointer-events"].map((p) => ["part.root", p])

export async function loadLabelCode(repo: string): Promise<ComponentCode & { classes: string[] }> {
  const classes = staticClasses(readFileSync(join(repo, LABEL_SOURCE), "utf8"), LABEL_SOURCE)
  return { ...(await componentCode(repo, [classes])), classes }
}

export function labelCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComponentCode & { classes: string[] }, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "text", noStates: "enabled" }, classes: () => code.classes, expectedFlags: ["dark", "groupDisabled", "peerDisabled"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream label.tsx). Not browser-rendered conformance and not accessibility conformance.",
    assumptions: [
      "Canonical configuration; 16 px root font size.",
      "Disabled appearance comes from context only: an ancestor group with data-disabled=true, or a preceding peer that is :disabled. The label itself has no disabled prop.",
    ],
    deferred: [],
    notes: ["line-height: leading-none (1 times the font size) has no canonical token; both platform values are reported as not represented in the contract.", "cursor: not-allowed beside a disabled peer is not a canonical property (unrepresented)."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.icon"] },
  }, options)
}

export const labelFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: { "pointer-events": "Figma has no pointer-event behavior; ignoring pointer input in a disabled group is a runtime behavior." },
  labels: { noParts: "text", noStates: "enabled" },
  observe: (o, part, property) => figmaValue(o, part, property),
  applicability: () => "compare",
}

export const labelFigmaReport = (input: ComponentInputs) => figmaParityReport(input, labelFigmaAdapter)
