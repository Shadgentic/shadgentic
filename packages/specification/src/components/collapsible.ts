// Collapsible parity adapters: the pinned upstream collapsible.tsx (Base UI Collapsible: Root,
// Trigger, Panel) and the read-only Figma Collapsible set. The module adds no class: its contract
// binds no token, so static parity has nothing to compare; the evidence records the evaluated
// composition and the attributes Base UI 1.9.0 renders (checked as server markup on the website).
// Disclosure, keyboard and focus behavior are Base UI runtime (Step 7).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, type ComponentInputs } from "./shared.ts"

export const COLLAPSIBLE_SOURCE = "apps/website/src/components/ui/collapsible.tsx"

export async function loadCollapsibleCode(repo: string): Promise<ComponentCode> {
  const text = readFileSync(join(repo, COLLAPSIBLE_SOURCE), "utf8")
  if (/className/.test(text)) throw new Error(`${COLLAPSIBLE_SOURCE}: the pinned module now declares classes; its contract binds none.`)
  return componentCode(repo, [], undefined, { composition: true })
}

const flag = (a: CanonicalAssignment, variable: string) => a.variables.get(variable) === true

/** The composition as Base UI 1.9.0 renders it: root, trigger and, while mounted, the panel. */
export function collapsibleTree(a: CanonicalAssignment): ElementSpec {
  const open = flag(a, "state:state.open")
  const state = { ...(open ? { "data-open": "" } : { "data-closed": "" }), ...(flag(a, "prop:prop.disabled") ? { "data-disabled": "" } : {}) }
  return {
    part: "part.root",
    tag: "div",
    classes: [],
    attrs: { "data-slot": "collapsible", ...state },
    children: [
      { part: "part.trigger", tag: "button", classes: [], attrs: { type: "button", "data-slot": "collapsible-trigger", "aria-expanded": String(open), ...state, ...(open ? { "data-panel-open": "" } : {}), ...(flag(a, "prop:prop.disabled") ? { disabled: "" } : {}) }, ...(flag(a, "state:state.focus-visible") ? { focused: true } : {}) },
      ...(flag(a, "part:part.content") ? [{ part: "part.content", tag: "div", classes: [], attrs: { "data-slot": "collapsible-content", ...state, ...(open ? {} : { hidden: "" }) } }] : []),
    ],
  }
}

export function collapsibleCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: ComponentCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: [], labels: { noParts: "trigger", noStates: "closed" }, classes: () => [], tree: (a) => collapsibleTree(a), expectedFlags: ["dark", "disabled", "focusVisible"] }, {
    scope: "Static code parity of the pinned upstream collapsible.tsx: the module declares no class and the contract binds no token, so no property is compared. The composition is enumerated over every presence of the panel and combination of open, disabled and focus as Base UI 1.9.0 renders it. Not runtime behavior and not accessibility conformance.",
    assumptions: ["Base UI 1.9.0 (installed; upstream declares 1.6.0, DSC-006, OI-011): a disabled trigger renders the native disabled attribute; the closed panel is unmounted unless keepMounted (then hidden)."],
    deferred: [{ context: "disclosure behavior", note: "Opening and closing, keyboard activation, focus, aria-controls and hiddenUntilFound are Base UI runtime behavior (Step 7)." }],
    notes: ["Appearance is the consumer's composition (DSC-004: no component tokens are needed)."],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
  }, options)
}

export const collapsibleFigmaAdapter: FigmaParityAdapter = {
  properties: [],
  unsupported: {},
  labels: { noParts: "trigger", noStates: "closed" },
  observe: (o, part, property) => figmaValue(o, part, property),
  applicability: () => "skip",
}

type Layer = { name: string; visible: boolean; children?: Layer[] }

/**
 * The Figma report. Every variant option is a platform-only example composition
 * (dev.collapsible-example-compositions), so no variant is decoded and nothing is compared; the
 * structural relationships each composition draws are recorded from the snapshot through the
 * binding's anatomy paths: where the trigger and the content are, and whether the content is
 * visible exactly when the State option is open.
 */
export function collapsibleFigmaReport(input: ComponentInputs) {
  const report = figmaParityReport(input, collapsibleFigmaAdapter)
  const set = input.sets.find((s) => s.entry.set.name === "Collapsible")!
  const anatomy = new Map(((set.entry.anatomy ?? []) as { part: string; representations: { path: string[] }[] }[]).map((a) => [a.part, a.representations.map((r) => r.path)]))
  const at = (layers: Layer[], path: string[]): Layer | undefined => {
    const [head, ...rest] = path
    const layer = layers.find((l) => l.name === head)
    return layer && rest.length ? at(layer.children ?? [], rest) : layer
  }
  const locate = (layers: Layer[], part: string) => {
    const found = (anatomy.get(part) ?? []).flatMap((p) => (at(layers, p) ? [{ path: p.join("/"), layer: at(layers, p)! }] : []))
    return found.length === 1 ? found[0] : undefined
  }
  const values = (set.snapshot.variants as { props: Record<string, string>; children: Layer[] }[]).map((v) => {
    const trigger = locate(v.children, "part.trigger")
    const content = locate(v.children, "part.content")
    const open = v.props.State === "open"
    return {
      scenario: "example composition",
      composition: v.props.variant,
      state: v.props.State,
      dir: v.props.dir,
      status: trigger && content && content.layer.visible === open ? "consistent" : "inconsistent",
      trigger: trigger?.path ?? null,
      content: content?.path ?? null,
      contentVisible: content?.layer.visible ?? null,
    }
  })
  return { ...report, representative: { property: "structural relationships of the example compositions", coverage: "presets", values } }
}
