// Machine-readable observation scope of a Figma parity report (scope version 1, ADR S6-23,
// docs/specs/figma-parity.md). Every canonical dimension is classified by how the snapshot
// covers it: observed (decoded from captured variant options or resolved layers), inferred
// (variable modes, boolean slots), simulated (platform-only options standing in for states),
// fixed (held at one value), unrepresented (no Figma representation), unsupported (options or
// properties Figma cannot express) or unverified (assumed, not evidenced). All of it is static
// evidence from a snapshot: nothing here is runtime behavior. Coverage is complete only when every
// set's snapshot is complete and every captured option decodes.

import type { ObservationScope } from "./observations.ts"

type Obj = Record<string, any>

export const OBSERVATION_SCOPE_VERSION = 1

export type Classification = "observed" | "inferred" | "simulated" | "fixed" | "unrepresented" | "unsupported" | "unverified"

export interface Dimension {
  kind: "prop" | "state" | "context" | "part"
  id: string
  classification: Classification
  values?: string[]
  via?: string
  reason?: string
}

export function observationScope(component: Obj, scope: ObservationScope, result: { comparisons: number; value: Record<string, number>; unsupportedProperties: Readonly<Record<string, string>> }) {
  const dimensions: Dimension[] = []
  const observedProps = new Map(scope.observed.props.map((p) => [p.prop, p.values]))
  for (const p of (component.props ?? []) as Obj[]) {
    const derived = ((component.states ?? []) as Obj[]).find((s) => s.derivedFrom?.prop === p.id)
    if (observedProps.has(p.id)) dimensions.push({ kind: "prop", id: p.id, classification: "observed", values: observedProps.get(p.id) })
    else if (scope.fixedProps.some((f) => f.prop === p.id)) {
      const fixed = scope.fixedProps.filter((f) => f.prop === p.id)
      dimensions.push({ kind: "prop", id: p.id, classification: "fixed", values: [...new Set(fixed.map((f) => f.value))], reason: fixed.map((f) => `${f.set}: ${f.reason}`).join("; ") })
    }
    else if (scope.contentProps.includes(p.id)) dimensions.push({ kind: "prop", id: p.id, classification: "fixed", reason: "content sample of a TEXT property; not enumerated" })
    else if (derived) dimensions.push({ kind: "prop", id: p.id, classification: scope.observed.states.includes(derived.id) ? "observed" : "unrepresented", via: derived.id })
    else dimensions.push({ kind: "prop", id: p.id, classification: "unrepresented", reason: "no Figma mapping; conditions over it are unsupported" })
  }
  for (const s of (component.states ?? []) as Obj[]) {
    const sim = scope.simulations.filter((x) => x.states.includes(s.id))
    const inactive = scope.inactiveStates.find((x) => x.state === s.id)
    if (scope.observed.states.includes(s.id)) dimensions.push({ kind: "state", id: s.id, classification: "observed", ...(sim.length ? { via: "variant option; also simulated" } : {}) })
    else if (sim.length) dimensions.push({ kind: "state", id: s.id, classification: "simulated", via: sim.map((x) => `${x.property}=${x.option} (${x.deviation}, ${x.status})`).join("; ") })
    else dimensions.push({ kind: "state", id: s.id, classification: "unrepresented", reason: inactive?.reason ?? "unmapped" })
  }
  for (const axis of (component.contexts ?? []) as string[]) {
    const mode = scope.modes.find((m) => m.axis === axis)
    const fixed = scope.fixedContexts.find((f) => f.axis === axis)
    const seen = scope.observed.contexts.find((c) => c.axis === axis)
    if (mode) dimensions.push({ kind: "context", id: axis, classification: "inferred", values: mode.values, via: "variable modes: every variant in each mode" })
    else if (seen) dimensions.push({ kind: "context", id: axis, classification: "observed", values: seen.values })
    else if (fixed) dimensions.push({ kind: "context", id: axis, classification: "fixed", values: [fixed.value], reason: fixed.reason })
    else dimensions.push({ kind: "context", id: axis, classification: "unrepresented", reason: "mapped, but no captured variant decodes it" })
  }
  for (const p of (component.parts ?? []) as Obj[]) {
    const boolean = scope.booleans.find((b) => b.part === p.id)
    const mapped = scope.anatomy.some((a) => a.parts.includes(p.id))
    const variantPart = scope.variantParts.find((x) => x.part === p.id)
    if (variantPart) dimensions.push({ kind: "part", id: p.id, classification: "observed", via: `variant property ${variantPart.property}` })
    else if (boolean) dimensions.push({ kind: "part", id: p.id, classification: "inferred", via: `boolean property ${boolean.property}, both ways where a layer references it` })
    else if (mapped) dimensions.push({ kind: "part", id: p.id, classification: "observed", via: "binding anatomy" })
    else if (scope.assumedPresent.includes(p.id)) dimensions.push({ kind: "part", id: p.id, classification: "unverified", reason: "assumed present: no binding property or anatomy mapping" })
    else dimensions.push({ kind: "part", id: p.id, classification: "fixed", reason: `required by the contract (${p.cardinality})` })
  }

  const incomplete: string[] = []
  for (const s of scope.sets) {
    const c = s.completeness ?? {}
    if (c.cartesian !== true) incomplete.push(`${s.name}: snapshot is not the complete variant product`)
    if (c.missing?.length) incomplete.push(`${s.name}: ${c.missing.length} variant(s) missing from the snapshot`)
    if (c.duplicates?.length) incomplete.push(`${s.name}: ${c.duplicates.length} duplicated variant(s)`)
    if (s.observedVariants !== s.variants) incomplete.push(`${s.name}: ${s.variants - s.observedVariants} variant(s) not decoded`)
  }
  if (scope.unsupportedObservations.length) incomplete.push(`${scope.unsupportedObservations.length} unsupported option(s)`)

  return {
    scopeVersion: OBSERVATION_SCOPE_VERSION,
    method: "Static decoding of read-only Figma component snapshots through the Figma binding; contract winners from the validation condition engine. Not runtime, rendering or accessibility evidence.",
    evidence: "static" as const,
    runtime: "not-verified" as const,
    sets: scope.sets.map((s) => ({ name: s.name, variants: s.variants, observedVariants: s.observedVariants, completeness: s.completeness })),
    dimensions,
    unsupported: [
      ...scope.unsupportedObservations.map((u) => ({ kind: "option" as const, set: u.set, property: u.property, option: u.option, variants: u.variants, reason: u.reason })),
      ...Object.entries(result.unsupportedProperties).map(([property, reason]) => ({ kind: "property" as const, property, reason })),
    ],
    assumptions: [
      ...(scope.modes.length ? [`Every variant is evaluated in each value of ${scope.modes.map((m) => m.axis).join(", ")} through variable modes (inferred, not captured per mode).`] : []),
      ...(scope.booleans.length ? ["Boolean slot properties are evaluated both ways only in variants whose layers reference them."] : []),
      ...scope.assumedPresent.map((p) => `${p} is assumed present.`),
      ...scope.platformProperties.map((x) => `${x.set} ${x.property}=${x.observed.join("|")} is observed as the canonical rendering; ${x.platformOnly.join("|")} are platform-only.`),
      ...scope.fixedProps.map((x) => `${x.set} holds ${x.prop} at ${x.value}: ${x.reason}.`),
    ],
    exclusions: [
      ...scope.inactiveStates.map((x) => ({ ref: x.state, reason: `inactive: ${x.reason}` })),
      ...scope.fixedContexts.map((x) => ({ ref: x.axis, reason: `fixed at ${x.value}: ${x.reason}` })),
      ...scope.unenumeratedProps.map((p) => ({ ref: p, reason: "not enumerated" })),
    ],
    coverage: { observations: scope.assignments, comparisons: result.comparisons, unverifiedComparisons: result.value.unverified ?? 0, complete: incomplete.length === 0, incomplete },
  }
}
