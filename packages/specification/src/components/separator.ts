// Separator parity adapters: the pinned upstream separator.tsx (a Base UI Separator with a static
// class list) and the read-only Figma Separator set. Base UI renders data-orientation from the
// orientation prop (SeparatorDataAttributes.orientation), which the cascade reads.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode } from "../code/component-code.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type CodeAdapterSpec, type ComponentInputs } from "./shared.ts"

export const SEPARATOR_SOURCE = "apps/website/src/components/ui/separator.tsx"
const PROPERTIES: [string, string][] = [["part.root", "background-color"], ["part.root", "height"], ["part.root", "width"]]
const ORIENTATION = "prop:prop.orientation"

export async function loadSeparatorCode(repo: string): Promise<ComponentCode & { classes: string[] }> {
  const classes = staticClasses(readFileSync(join(repo, SEPARATOR_SOURCE), "utf8"), SEPARATOR_SOURCE)
  return { ...(await componentCode(repo, [classes])), classes }
}

export function separatorCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComponentCode & { classes: string[] }, options: { memoize?: boolean } = {}) {
  const spec: CodeAdapterSpec = {
    properties: PROPERTIES,
    labels: { noParts: "root", noStates: "rest" },
    classes: () => code.classes,
    // Base UI primitive behavior: data-orientation="<orientation>".
    extraFlags: [[ORIENTATION, "horizontal", "horizontal"], [ORIENTATION, "vertical", "vertical"]],
    expectedFlags: ["dark", "horizontal", "vertical"],
  }
  return codeParityReport(input, code, spec, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream separator.tsx). Not browser-rendered conformance and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Base UI 1.9.0 Separator renders data-orientation from the orientation prop."],
    deferred: [],
    notes: ["The separator's length is layout, not a canonical property: the horizontal w-full width is reported as not represented in the contract; vertical self-stretch is unrepresented."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

/** Figma: only the thickness is canonical; the other dimension is a sample length. */
export const separatorFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "root", noStates: "rest" },
  observe: (o, part, property) =>
    figmaValue(o, part, property, {
      height: (x) => x.assignment.props.get("prop.orientation") === "horizontal",
      width: (x) => x.assignment.props.get("prop.orientation") === "vertical",
    }),
  applicability: () => "compare",
}

export const separatorFigmaReport = (input: ComponentInputs) => figmaParityReport(input, separatorFigmaAdapter)
