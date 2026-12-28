// Input parity adapters: the pinned upstream input.tsx (the Base UI Input, a native input, with a
// static class list) and the read-only Figma Input set. The value and type are consumer-controlled:
// the placeholder and the file selector button are pseudo-element parts, checked where present;
// type=file is the representative non-text type. Evaluated at the md viewport and up.

import type { CodeState } from "../code/cascade.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"
import { loadTextControlCode, textControlApplies, textControlFigmaAdapter, textControlTree, type TextControlCode } from "./text-control.ts"

export const INPUT_SOURCE = "apps/website/src/components/ui/input.tsx"
const ROOT = ["background-color", "border-color", "border-width", "radius", "height", "padding-inline-start", "padding-inline-end", "padding-block", "font-size", "line-height", "ring-width", "ring-color", "opacity"]
const PROPERTIES: [string, string][] = [
  ...ROOT.map((p) => ["part.root", p] as [string, string]),
  ["part.placeholder", "foreground-color"],
  ...["height", "font-size", "font-weight", "foreground-color", "background-color", "border-width"].map((p) => ["part.file-button", p] as [string, string]),
]

export const loadInputCode = (repo: string) => loadTextControlCode(repo, INPUT_SOURCE)

/** Representative viewport: the font size below md (text-base), which the contract does not describe. */
export function belowMdFontSize(code: TextControlCode, tag: "input" | "textarea") {
  const v = code.belowMd.elements({ part: "part.root", tag, classes: code.classes, attrs: { "data-slot": tag } }, { dark: false, dir: "ltr" } as CodeState).get("part.root|font-size")?.value
  return v?.kind === "length" ? v.px : null
}

export function inputCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: TextControlCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "empty", noStates: "rest" }, classes: () => [], tree: (a) => textControlTree(code, "input", a), applies: textControlApplies, expectedFlags: ["dark", "disabled", "focusVisible", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream input.tsx) at the md viewport and up, over every combination of focus, disabled and invalid states and of placeholder and file-button presence. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Viewport at least 48rem: md:text-sm applies.", "The file selector button is present for type=file; the placeholder while the value is empty."],
    deferred: [
      { context: "text entry", note: "Value entry, selection, autofill and native validation are runtime behavior (Step 7)." },
      { context: "Field composition", note: "Field context selectors (group/field) are not evaluated; Field is not onboarded." },
    ],
    notes: ["The value's color is inherited (not compared). The input type is not enumerated: type=file stands for the representative non-text type; other types share the text styling.", "Width, min-width, transitions and the file button's inline-flex are layout."],
    // Pseudo-element styles are declared whether or not the browser renders the pseudo-element.
    expectedScope: { fixedContexts: [], assumedPresent: ["part.placeholder", "part.file-button"] },
    representative: { coverage: "representative", values: [{ scenario: "viewport below md", property: "font-size", computed: belowMdFontSize(code, "input"), status: "not-represented" }] },
  }, options)
}

export const inputFigmaAdapter = textControlFigmaAdapter(PROPERTIES)
export const inputFigmaReport = (input: ComponentInputs) => figmaParityReport(input, inputFigmaAdapter)
