// Kbd parity adapters: the pinned upstream kbd.tsx (a native kbd with a static class list) and
// the read-only Figma Kbd set. Inside tooltip content (an ancestor data-slot="tooltip-content")
// the colors change; the binding realizes that context through an ancestor marker. KbdGroup is
// composition (an inline row of keys) and is not compared.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode } from "../code/component-code.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const KBD_SOURCE = "apps/website/src/components/ui/kbd.tsx"
const ROOT = ["background-color", "foreground-color", "height", "radius", "padding-inline-start", "padding-inline-end", "gap", "font-size", "line-height", "font-weight", "pointer-events"]
const PROPERTIES: [string, string][] = [...ROOT.map((p) => ["part.root", p] as [string, string]), ["part.icon", "icon-size"]]

/** The Kbd class list (the module's first cn call; KbdGroup's is the second). */
export async function loadKbdCode(repo: string): Promise<ComponentCode & { classes: string[] }> {
  const source = readFileSync(join(repo, KBD_SOURCE), "utf8")
  const kbd = source.slice(0, source.indexOf("function KbdGroup"))
  const classes = staticClasses(kbd, KBD_SOURCE)
  const code = await componentCode(repo, [classes], (declarations, _state, ev, _extra, set) => {
    // [&_svg:not([class*='size-'])]:size-3 sizes any svg child.
    set("part.icon", "icon-size", ev(declarations.icon.get("width")))
  })
  return { ...code, classes }
}

export function kbdCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComponentCode & { classes: string[] }, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "key", noStates: "rest" }, classes: () => code.classes, expectedFlags: ["dark", "inTooltip"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream kbd.tsx). Not browser-rendered conformance and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Tooltip content is an ancestor with data-slot=tooltip-content."],
    deferred: [],
    notes: ["min-w-5 (minimum width) and font-sans are not canonical properties (unrepresented). KbdGroup (inline-flex items-center gap-1) is composition and is not compared."],
    expectedScope: { fixedContexts: [], assumedPresent: ["part.icon"] },
  }, options)
}

export const kbdFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: { "pointer-events": "Figma has no pointer-event behavior." },
  labels: { noParts: "key", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property),
  applicability: (o, part) => (part !== "part.root" && !o.assignment.variables.get(`part:${part}`) ? "skip" : "compare"),
}

export const kbdFigmaReport = (input: ComponentInputs) => figmaParityReport(input, kbdFigmaAdapter)
