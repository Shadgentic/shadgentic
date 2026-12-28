// Switch parity adapters: the pinned upstream switch.tsx (Base UI Switch root and thumb) and the
// read-only Figma Switch and SwitchThumb sets. Size reaches the thumb through data-size
// (group/switch); checked through data-checked or data-unchecked on both elements. The thumb's
// offset is a static transform (translate-x), which is not compared: its runtime position and
// transition are verified in Step 7 (it is physical: positive in right-to-left documents too).

import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { choiceAttributes, slotClasses } from "./choice-control.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const SWITCH_SOURCE = "apps/website/src/components/ui/switch.tsx"
const PROPERTIES: [string, string][] = [
  ...["width", "height", "background-color", "border-color", "border-width", "radius", "ring-width", "ring-color", "opacity"].map((p) => ["part.root", p] as [string, string]),
  ...["width", "height", "background-color", "radius"].map((p) => ["part.thumb", p] as [string, string]),
]

export type SwitchCode = ComponentCode & { root: string[]; thumb: string[] }

export async function loadSwitchCode(repo: string): Promise<SwitchCode> {
  const [root, thumb] = [slotClasses(repo, SWITCH_SOURCE, "switch"), slotClasses(repo, SWITCH_SOURCE, "switch-thumb")]
  return { ...(await componentCode(repo, [root, thumb])), root, thumb }
}

export function switchTree(code: SwitchCode, a: CanonicalAssignment): ElementSpec {
  const attrs = choiceAttributes(a)
  const size = a.props.get("prop.size")!
  return { part: "part.root", tag: "span", classes: code.root, attrs: { "data-slot": "switch", "data-size": size, role: "switch", ...attrs }, children: [{ part: "part.thumb", tag: "span", classes: code.thumb, attrs: { "data-slot": "switch-thumb", ...attrs } }] }
}

export function switchCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: SwitchCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: PROPERTIES, labels: { noParts: "track", noStates: "unchecked" }, classes: () => [], tree: (a) => switchTree(code, a), expectedFlags: ["dark", "focusVisible", "invalid"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream switch.tsx) over both sizes and every combination of checked, focus, disabled and invalid, with the attributes Base UI renders for each. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "Base UI 1.9.0 (installed; upstream declares 1.6.0, OI-011): span root and thumb, both with data-checked or data-unchecked; data-disabled."],
    deferred: [
      { context: "thumb position and motion", note: "The checked offset reads component.switch.default.thumb-offset or component.switch.sm.thumb-offset (translate-x, negated in right-to-left documents); transforms are not compared statically. Its right-to-left position is verified in the browser (OI-063); the transition and reduced-motion behavior in Step 7." },
      { context: "interaction and form integration", note: "Toggling, keyboard and the hidden native input are Base UI runtime behavior (Step 7)." },
      { context: "Field composition", note: "group/field-label selectors are not evaluated; Field is not onboarded." },
    ],
    notes: ["The hit area (::after inset), transitions and the thumb transform are not canonical properties."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

const SET_PARTS: Record<string, readonly string[]> = { Switch: ["part.root", "part.thumb"], SwitchThumb: ["part.thumb"] }

export const switchFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "track", noStates: "unchecked" },
  observe: (o, part, property) => figmaValue(o, part, property, { width: () => true, height: () => true }),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) ? "compare" : "skip"),
}

export const switchFigmaReport = (input: ComponentInputs) => figmaParityReport(input, switchFigmaAdapter)
