// Figma Button parity: every variant of the read-only component snapshot, with each icon-slot
// combination, in light and dark, against the canonical contract. Value and dependency are
// reported separately; approximations, inheritance, unsupported capabilities and mismatches are
// distinct. Static evidence from Figma data; no runtime or accessibility conformance.
//
// Button is the first adapter of the shared Figma parity core (src/parity/figma/): decoding of
// variants, conditions, anatomy resolution, comparison and grouping are shared; which layer
// represents each part comes from the binding's anatomy. This file holds only what is
// Button-specific: which layer property carries each contract property, which properties apply to
// a variant, the D3 active-state simulation and the anatomy check.

import { figmaComparator, variableToken, type FigmaValue } from "./parity/figma/compare.ts"
import { evaluateFigmaParity, type FigmaParityAdapter } from "./parity/figma/figma-parity.ts"
import type { Observation } from "./parity/figma/observations.ts"
import { observationScope } from "./parity/figma/scope.ts"
import { figmaValue } from "./parity/figma/values.ts"
import type { Snapshot } from "@shadgentic/tokens"

export { variableToken, type FigmaValue } from "./parity/figma/compare.ts"
export type { FigmaIssue } from "./parity/figma/figma-parity.ts"

type Obj = Record<string, any>

export interface FigmaButtonInputs {
  configuration: Obj
  tokenSets: Obj[]
  button: Obj
  figmaBinding: Obj
  variables: Snapshot
  component: Obj
  /** sha256 of the component snapshot file (anatomy verification evidence). */
  componentDigest?: string
}

/** D3: the platform-only `active` option shows the pressed appearance on top of hover. */
export const FIGMA_SIMULATIONS: Record<string, string[]> = { "dev.button-active-simulation": ["state.hover", "state.pressed"] }

/** Contract properties Figma cannot express at all. */
export const UNSUPPORTED_IN_FIGMA: Record<string, string> = {
  "pointer-events": "Figma has no pointer-event behavior; activation prevention is a runtime behavior.",
  "translate-y": "The pressed offset is not shown (D3 simulation).",
}

const PROPERTIES: [string, string][] = [
  ...["background-color", "foreground-color", "border-color", "border-width", "radius", "height", "width", "padding-inline-start", "padding-inline-end", "gap", "font-size", "line-height", "font-weight", "opacity", "translate-y", "text-decoration", "text-underline-offset", "ring-width", "ring-color", "pointer-events"].map((p) => ["part.root", p] as [string, string]),
  ["part.icon-start", "icon-size"],
  ["part.icon-end", "icon-size"],
  ["part.icon", "icon-size"],
]

/** Properties that only apply to a text label; icon-only variants have none. */
const LABEL_PROPERTIES = new Set(["font-size", "line-height", "font-weight", "padding-inline-start", "padding-inline-end", "gap", "text-decoration", "text-underline-offset"])

/** Icon-only variants carry the content icon instead of a label. */
const iconOnly = (layers: ReadonlyMap<string, Obj>) => layers.has("part.icon")

/** How Figma represents one Button property in an observed variant. */
export const figmaValueOf = (o: Observation, part: string, property: string): FigmaValue | undefined =>
  figmaValue(o, part, property, { labelInset: true, width: (x) => iconOnly(x.layers), contentIcon: "part.icon" })

export const buttonFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: UNSUPPORTED_IN_FIGMA,
  labels: { noParts: "no-icons", noStates: "rest" },
  simulations: FIGMA_SIMULATIONS,
  observe: figmaValueOf,
  applicability(o, part, property) {
    const only = iconOnly(o.layers)
    if (part !== "part.root" && !o.assignment.variables.get(`part:${part}`)) return "skip"
    // Gap separates an icon from the label; without icons there is nothing to space.
    const slots = o.assignment.parts.get("part.icon-start") || o.assignment.parts.get("part.icon-end")
    if ((only && part === "part.root" && LABEL_PROPERTIES.has(property)) || (property === "gap" && !slots)) return "not-applicable"
    return "compare"
  },
}

/** Resolvers and the shared comparison for the Button inputs (reports and slices). */
export const createFigmaEvaluator = (input: FigmaButtonInputs) => figmaComparator(input, UNSUPPORTED_IN_FIGMA)

const figmaEntry = (input: Pick<FigmaButtonInputs, "button" | "figmaBinding">) => {
  const entries = (input.figmaBinding.components as Obj[]).filter((c) => c.use.contract === input.button.id)
  if (entries.length !== 1) throw new Error(`Expected one Figma component set for ${input.button.id}, found ${entries.length}.`)
  return entries[0]!
}

// The observation scope the report's coverage line describes; a contract, binding or snapshot
// change that alters it fails instead of silently changing what the report claims.
const EXPECTED_SCOPE = {
  simulations: [["state", "active", "state.hover+state.pressed"]],
  inactiveStates: ["state.expanded", "state.popup-trigger"],
  fixedContexts: ["sg.config.axis.button-group"],
  unsupportedObservations: 0,
}

/** Observations of the Button snapshot (labels, slices and tests). */
export function buttonFigmaParityRun(input: FigmaButtonInputs) {
  return evaluateFigmaParity(
    {
      component: input.button,
      configuration: input.configuration,
      tokenSets: input.tokenSets,
      figmaBinding: input.figmaBinding,
      variables: input.variables,
      sets: [{ entry: figmaEntry(input), snapshot: input.component, snapshotDigest: input.componentDigest }],
    },
    buttonFigmaAdapter,
  )
}

export function buildFigmaButtonParity(input: FigmaButtonInputs) {
  const r = buttonFigmaParityRun(input)
  const { scope } = r
  const actual = {
    simulations: scope.simulations.map((s) => [s.property, s.option, s.states.join("+")]),
    inactiveStates: scope.inactiveStates.map((s) => s.state),
    fixedContexts: scope.fixedContexts.map((f) => f.axis),
    unsupportedObservations: scope.unsupportedObservations.length,
  }
  if (JSON.stringify(actual) !== JSON.stringify(EXPECTED_SCOPE)) throw new Error(`Figma Button observation scope changed: ${JSON.stringify(actual)}.`)

  // Anatomy, slots and logical direction for every variant; the property names come from the binding.
  const entry = figmaEntry(input)
  const nameOf = (target: (t: Obj) => boolean) => ((entry.properties as Obj[]).find((p) => target(p.target))?.figma.name as string | undefined) ?? "(unmapped)"
  const startProperty = nameOf((t) => t.partPresent === "part.icon-start")
  const endProperty = nameOf((t) => t.partPresent === "part.icon-end")
  const labelProperty = nameOf((t) => t.prop === "prop.children")
  const labelPropertyId = (entry.properties as Obj[]).find((p) => p.target.prop === "prop.children")?.private?.propertyId as string | undefined
  const variants = input.component.variants as Obj[]
  // Resolved layers per variant (identity through the binding's anatomy; shared by its observations).
  const layersOf = new Map(r.observations.map((o) => [o.variant, o.layers]))
  const anatomy: Obj[] = []
  for (const variant of variants) {
    const names = (variant.children as Obj[]).map((c) => c.name)
    const layers = layersOf.get(variant) ?? new Map<string, Obj>()
    if (iconOnly(layers)) {
      if (variant.children.length !== 1 || variant.children[0] !== layers.get("part.icon")) anatomy.push({ variant: variant.props, problems: [`icon-only structure ${names.join(", ")}`] })
      continue
    }
    // Logical order: inline-start, label, inline-end; mirrored in RTL variants.
    const expected = ["part.icon-start", "part.label", "part.icon-end"].map((p) => layers.get(p))
    const order = variant.props.dir === "ltr" ? expected : [...expected].reverse()
    const problems = [
      ...(order.some((l, i) => !l || variant.children[i] !== l) || variant.children.length !== 3 ? [`child order ${names.join(", ")}`] : []),
      // The slot identities resolve only through their bound component properties; the label
      // frame resolves by path, and its text layer must carry the bound label property.
      ...(!layers.has("part.icon-start") ? [`inline-start slot is not bound to ${startProperty}`] : []),
      ...(!layers.has("part.icon-end") ? [`inline-end slot is not bound to ${endProperty}`] : []),
      ...(!((layers.get("part.label")?.children ?? []) as Obj[]).some((c) => c.type === "TEXT" && labelPropertyId && c.propertyRefs?.characters === labelPropertyId) ? [`label text is not bound to ${labelProperty}`] : []),
    ]
    if (problems.length) anatomy.push({ variant: variant.props, problems })
  }

  return {
    observationScope: observationScope(input.button, scope, { comparisons: r.comparisons, value: r.value, unsupportedProperties: UNSUPPORTED_IN_FIGMA }),
    coverage: { variants: variants.length, colorModes: scope.modes.find((m) => m.axis === "sg.config.axis.color-mode")!.values.length, iconSlotCombinations: "4 (labelled sizes); content icon (icon-only sizes)", comparisons: r.comparisons, notApplicableLabelProperties: r.notApplicable },
    value: r.value,
    dependency: r.dependency,
    anatomy: { variantsChecked: variants.length, problems: anatomy, resolution: r.scope.anatomy },
    issues: r.issues,
  }
}
