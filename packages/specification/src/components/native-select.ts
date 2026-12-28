// Native Select parity adapters: the pinned upstream native-select.tsx (a wrapper, a native select
// with a static class list, the lucide chevron, NativeSelectOption and NativeSelectOptGroup) and the
// read-only Figma NativeSelect sets. The select's states are its own (composition cascade: the
// focused element, the disabled attribute, aria-invalid); the wrapper dims through
// has-[select:disabled]. The open option list is the browser's native menu: not static styling.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const NATIVE_SELECT_SOURCE = "apps/website/src/components/ui/native-select.tsx"
const SELECT = ["height", "radius", "border-width", "border-color", "background-color", "padding-inline-start", "padding-inline-end", "padding-block", "font-size", "ring-width", "ring-color"]
const PROPERTIES: [string, string][] = [["part.root", "opacity"], ...SELECT.map((p) => ["part.select", p] as [string, string]), ["part.icon", "icon-size"], ["part.icon", "foreground-color"]]

export type NativeSelectCode = ComponentCode & { wrapper: string[]; select: string[]; icon: string[]; option: string[]; optgroup: string[] }

export async function loadNativeSelectCode(repo: string): Promise<NativeSelectCode> {
  const text = readFileSync(join(repo, NATIVE_SELECT_SOURCE), "utf8")
  const literal = (re: RegExp, what: string) => {
    const m = re.exec(text)?.[1]
    if (!m) throw new Error(`${NATIVE_SELECT_SOURCE}: no ${what} class list.`)
    return m.split(/\s+/).filter(Boolean)
  }
  const wrapper = literal(/cn\(\s*"(group\/native-select[^"]+)"/, "wrapper")
  const select = literal(/data-slot="native-select"[\s\S]*?className="([^"]+)"/, "select")
  const icon = literal(/<ChevronDownIcon className="([^"]+)"/, "icon")
  const option = slotLiterals(text, NATIVE_SELECT_SOURCE, "native-select-option")
  const optgroup = slotLiterals(text, NATIVE_SELECT_SOURCE, "native-select-optgroup")
  const code = await componentCode(repo, [wrapper, select, icon, option, optgroup], undefined, { composition: true })
  return { ...code, wrapper, select, icon, option, optgroup }
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

/** The wrapper, the select with one option, and the chevron. */
export function nativeSelectTree(code: NativeSelectCode, a: CanonicalAssignment): ElementSpec {
  const size = a.props.get("prop.size")!
  return {
    part: "part.root", tag: "div", classes: code.wrapper, attrs: { "data-slot": "native-select-wrapper", "data-size": size },
    children: [
      {
        part: "part.select", tag: "select", classes: code.select,
        attrs: { "data-slot": "native-select", "data-size": size, ...(flag(a, "state:state.invalid") ? { "aria-invalid": "true" } : {}), ...(flag(a, "prop:prop.disabled") ? { disabled: "" } : {}) },
        ...(flag(a, "state:state.focus-visible") ? { focused: true } : {}),
        children: [{ tag: "option", classes: code.option, attrs: { "data-slot": "native-select-option" } }],
      },
      { part: "part.icon", tag: "svg", classes: code.icon, attrs: { "data-slot": "native-select-icon", "aria-hidden": "true" } },
    ],
  }
}

export function nativeSelectCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: NativeSelectCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "select", noStates: "rest" }, classes: () => [], tree: (a) => nativeSelectTree(code, a), expectedFlags: ["dark", "disabled", "focusVisible", "hover", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream native-select.tsx) over every size and combination of hover, focus, disabled and invalid, as a composed tree (wrapper, select with one option, icon). Not the browser's native menu, not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "appearance: none removes the platform's select rendering; options and optgroups use the system Canvas and CanvasText colors inside the platform menu."],
    deferred: [{ context: "native menu and interaction", note: "The open option list, keyboard selection, typeahead and option rendering are the browser's and platform's (Step 7)." }],
    notes: ["The icon is positioned at right-2.5 and the select's end padding is pr-8: both physical (OI-002).", "::selection colors, transitions and widths are not canonical properties; option colors are system colors (not tokens)."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

export const nativeSelectFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "select", noStates: "rest" },
  // The chevron sits over the select's pr-8 in code (absolute) and after it in Figma (in flow).
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true, inFlowEndIcon: { "part.select": "part.icon" } }),
  applicability: () => "compare",
}

export const nativeSelectFigmaReport = (input: ComponentInputs) => figmaParityReport(input, nativeSelectFigmaAdapter)
