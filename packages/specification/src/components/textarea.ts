// Textarea parity adapters: the pinned upstream textarea.tsx (a native textarea that sizes to its
// content) and the read-only Figma Textarea set. Rows, dimensions and resizing are consumer-
// controlled; the placeholder is a pseudo-element part. Evaluated at the md viewport and up.

import { belowMdFontSize } from "./input.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"
import { loadTextControlCode, textControlApplies, textControlFigmaAdapter, textControlTree, type TextControlCode } from "./text-control.ts"

export const TEXTAREA_SOURCE = "apps/website/src/components/ui/textarea.tsx"
const ROOT = ["background-color", "border-color", "border-width", "radius", "min-height", "padding-inline-start", "padding-inline-end", "padding-block", "font-size", "line-height", "ring-width", "ring-color", "opacity"]
const PROPERTIES: [string, string][] = [...ROOT.map((p) => ["part.root", p] as [string, string]), ["part.placeholder", "foreground-color"]]

export const loadTextareaCode = (repo: string) => loadTextControlCode(repo, TEXTAREA_SOURCE)

export function textareaCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: TextControlCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "empty", noStates: "rest" }, classes: () => [], tree: (a) => textControlTree(code, "textarea", a), applies: textControlApplies, expectedFlags: ["dark", "disabled", "focusVisible", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream textarea.tsx) at the md viewport and up, over every combination of focus, disabled and invalid states and of placeholder presence. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Viewport at least 48rem: md:text-sm applies."],
    deferred: [
      { context: "text entry and sizing", note: "Text entry, field-sizing: content growth, rows and user resizing are runtime behavior (Step 7)." },
      { context: "Field composition", note: "Field context selectors are not evaluated; Field is not onboarded." },
    ],
    notes: ["The text color is inherited (not compared). Width, display and field-sizing are layout."],
    // Pseudo-element styles are declared whether or not the browser renders the pseudo-element.
    expectedScope: { fixedContexts: [], assumedPresent: ["part.placeholder"] },
    representative: { coverage: "representative", values: [{ scenario: "viewport below md", property: "font-size", computed: belowMdFontSize(code, "textarea"), status: "not-represented" }] },
  }, options)
}

export const textareaFigmaAdapter = textControlFigmaAdapter(PROPERTIES, { "min-height": "Figma frames have a fixed height; a minimum height that grows with content (field-sizing) is not expressible." })
export const textareaFigmaReport = (input: ComponentInputs) => figmaParityReport(input, textareaFigmaAdapter)
