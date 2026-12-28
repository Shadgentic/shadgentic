// Canonical assignment enumeration for static parity (ADR S6-4, S6-7). Derived from the
// component contract, the configuration and the platform binding; pure. The scope it records
// (dimensions, fixed contexts, assumed parts, excluded state combinations) is part of every
// report's evidence, and nothing outside it is evaluated or claimed.
//
// Dimensions, outermost first:
//   1. enum properties, in contract order, over their declared values;
//   2. contexts the binding realizes (a component context mapping, or binding modes for the
//      axis), in contract order, over the axis values; other contexts are fixed at the axis's
//      first value and reported as fixed;
//   3. optional parts the binding maps, as presence combinations (bit i = part i); optional parts
//      the binding does not map are assumed present and reported;
//   4. state combinations over the contract states (bit i = state i), without combinations that
//      contain a verified exclusion (unverified exclusions are enumerated).
// An adapter may fix an enum property at one declared value (`fixedProps`, with a reason, as
// fixed contexts are): it is enumerated with that single value and reported as fixed. Likewise an
// adapter may hold a mapped optional part present (`fixedParts`, with a reason): it leaves the
// presence combinations and is reported as fixed. Either needs an independence test showing that
// the fixed dimension changes no compared value (ADR S6-81).
// Boolean properties enter only through the derived states they define. Any other property is
// outside the scope and listed as unenumerated (held at its contract default, for example
// Button's focusable-when-disabled = false); a condition over it is unsupported (throws).

import type { ConditionValue } from "@shadgentic/validation"

type Obj = Record<string, any>

export interface CanonicalAssignment {
  /** Enumerated enum properties. */
  props: ReadonlyMap<string, string>
  /** Every contract context: enumerated or fixed. */
  contexts: ReadonlyMap<string, string>
  /** Presence of enumerated optional parts. */
  parts: ReadonlyMap<string, boolean>
  /** Active contract states (derived states included). */
  states: ReadonlySet<string>
  /** Condition-engine variables (`prop:`, `state:`, `part:`, `context:`). */
  variables: ReadonlyMap<string, ConditionValue>
}

export interface EnumerationScope {
  /** Enumerated enum properties (a fixed property has its one value). */
  props: { id: string; values: string[] }[]
  /** Enum properties held at one value, with the reason (adapter-declared; absent when none). */
  fixedProps?: { id: string; value: string; reason: string }[]
  /** Mapped optional parts held present, with the reason (adapter-declared; absent when none). */
  fixedParts?: { id: string; reason: string }[]
  /** Props outside the enumeration, held at their contract default (undefined when none). */
  unenumeratedProps: { id: string; type: string; default?: unknown }[]
  contexts: { axis: string; values: string[] }[]
  fixedContexts: { axis: string; value: string; reason: string }[]
  parts: string[]
  assumedPresent: string[]
  states: string[]
  /** Verified exclusions (state lists) whose combinations are not enumerated. */
  excluded: string[][]
  stateCombinations: string[][]
  partCombinations: boolean[][]
  /** Condition-engine variables every assignment defines. */
  variables: string[]
  /** Product of all dimensions after exclusions. */
  assignments: number
}

const local = (id: string) => id.slice(id.lastIndexOf(".") + 1)

export function enumerationScope(component: Obj, configuration: Obj, binding: Obj, fixed: readonly { id: string; value: string; reason: string }[] = [], fixedParts: readonly { id: string; reason: string }[] = []): EnumerationScope {
  const entry = ((binding.components ?? []) as Obj[]).find((c) => c.use?.contract === component.id)
  if (!entry) throw new Error(`${binding.id} does not map ${component.id}.`)
  const axes = new Map((configuration.axes as Obj[]).map((a) => [a.id, a]))

  const fixedBy = new Map(fixed.map((f) => [f.id, f]))
  const props = ((component.props ?? []) as Obj[]).filter((p) => p.type === "enum").map((p) => {
    const f = fixedBy.get(p.id)
    if (f && !(p.values as string[]).includes(f.value)) throw new Error(`${component.id}: fixed ${p.id}=${f.value} is not a declared value.`)
    return { id: p.id as string, values: f ? [f.value] : [...(p.values as string[])] }
  })
  for (const f of fixed) if (!props.some((p) => p.id === f.id)) throw new Error(`${component.id}: fixed ${f.id} is not an enum property.`)
  const derivedSources = new Set(((component.states ?? []) as Obj[]).flatMap((s) => (s.derivedFrom ? [s.derivedFrom.prop as string] : [])))
  const unenumeratedProps = ((component.props ?? []) as Obj[])
    .filter((p) => p.type !== "enum" && !derivedSources.has(p.id))
    .map((p) => ({ id: p.id as string, type: p.type as string, ...(p.default !== undefined ? { default: p.default } : {}) }))

  const realized = new Set<string>([...((entry.contexts ?? []) as Obj[]).map((m) => m.target.context), ...((binding.modes ?? []) as Obj[]).map((m) => m.axis)])
  const contexts: EnumerationScope["contexts"] = []
  const fixedContexts: EnumerationScope["fixedContexts"] = []
  for (const axisId of (component.contexts ?? []) as string[]) {
    const values = ((axes.get(axisId)?.values ?? []) as Obj[]).map((v) => v.id as string)
    if (!values.length) throw new Error(`Unknown context axis ${axisId}.`)
    if (realized.has(axisId)) contexts.push({ axis: axisId, values })
    else fixedContexts.push({ axis: axisId, value: values[0]!, reason: `${binding.id} does not realize ${axisId}` })
  }

  const mappedParts = new Set(((entry.parts ?? []) as Obj[]).map((m) => m.target.part))
  const optional = ((component.parts ?? []) as Obj[]).filter((p) => p.cardinality === "0..1" || p.cardinality === "0..n").map((p) => p.id as string)
  for (const f of fixedParts) if (!optional.includes(f.id) || !mappedParts.has(f.id)) throw new Error(`${component.id}: fixed part ${f.id} is not a mapped optional part.`)
  const heldPresent = new Set(fixedParts.map((f) => f.id))
  const parts = optional.filter((p) => mappedParts.has(p) && !heldPresent.has(p))
  const assumedPresent = optional.filter((p) => !mappedParts.has(p))

  const states = ((component.states ?? []) as Obj[]).map((s) => s.id as string)
  const excluded = ((component.exclusions ?? []) as Obj[]).filter((e) => e.evidence?.verification === "verified").map((e) => e.states as string[])
  const stateCombinations: string[][] = []
  for (let mask = 0; mask < 1 << states.length; mask++) {
    const s = states.filter((_, i) => mask & (1 << i))
    if (!excluded.some((ex) => ex.every((x) => s.includes(x)))) stateCombinations.push(s)
  }
  const partCombinations: boolean[][] = []
  for (let mask = 0; mask < 1 << parts.length; mask++) partCombinations.push(parts.map((_, i) => Boolean(mask & (1 << i))))

  const derived = new Map(((component.states ?? []) as Obj[]).filter((s) => s.derivedFrom).map((s) => [s.id as string, s.derivedFrom.prop as string]))
  const variables = [
    ...props.map((p) => `prop:${p.id}`),
    ...states.map((s) => (derived.has(s) ? `prop:${derived.get(s)}` : `state:${s}`)),
    ...((component.parts ?? []) as Obj[]).map((p) => `part:${p.id}`),
    ...((component.contexts ?? []) as string[]).map((c) => `context:${c}`),
  ]
  const assignments = props.reduce((n, p) => n * p.values.length, 1) * contexts.reduce((n, c) => n * c.values.length, 1) * partCombinations.length * stateCombinations.length
  return { props, ...(fixed.length ? { fixedProps: [...fixed] } : {}), ...(fixedParts.length ? { fixedParts: [...fixedParts] } : {}), unenumeratedProps, contexts, fixedContexts, parts, assumedPresent, states, excluded, stateCombinations, partCombinations, variables, assignments }
}

/** Every assignment of the scope, in deterministic nested order (first dimension outermost). */
export function* assignmentsOf(component: Obj, scope: EnumerationScope): Generator<CanonicalAssignment> {
  const stateDefs = new Map(((component.states ?? []) as Obj[]).map((s) => [s.id as string, s]))
  const allParts = ((component.parts ?? []) as Obj[]).map((p) => p.id as string)
  const required = new Set(((component.parts ?? []) as Obj[]).filter((p) => p.cardinality === "1" || p.cardinality === "1..n").map((p) => p.id as string))
  const heldPresent = new Set((scope.fixedParts ?? []).map((f) => f.id))
  // State variables per combination, computed once.
  const stateEntries = scope.stateCombinations.map((combination) => {
    const states = new Set(combination)
    const entries: [string, ConditionValue][] = scope.states.map((id) => {
      const def = stateDefs.get(id)!
      const active = states.has(id)
      if (!def.derivedFrom) return [`state:${id}`, active]
      const allowed = def.derivedFrom.in as ConditionValue[]
      if (allowed.length !== 1 || typeof allowed[0] !== "boolean") throw new Error(`Derived state ${id} needs a single boolean value to be enumerated.`)
      return [`prop:${def.derivedFrom.prop}`, active ? allowed[0] : !allowed[0]]
    })
    return { states, entries }
  })
  const propTuples = product(scope.props.map((p) => p.values))
  const contextTuples = product(scope.contexts.map((c) => c.values))
  for (const propValues of propTuples) {
    const props = new Map(scope.props.map((p, i) => [p.id, propValues[i]!]))
    for (const contextValues of contextTuples) {
      const contexts = new Map<string, string>([...scope.contexts.map((c, i) => [c.axis, contextValues[i]!] as [string, string]), ...scope.fixedContexts.map((f) => [f.axis, f.value] as [string, string])])
      for (const presence of scope.partCombinations) {
        const parts = new Map(scope.parts.map((p, i) => [p, presence[i]!]))
        const base: [string, ConditionValue][] = [
          ...[...props].map(([id, v]) => [`prop:${id}`, v] as [string, ConditionValue]),
          ...allParts.map((p) => [`part:${p}`, required.has(p) || scope.assumedPresent.includes(p) || heldPresent.has(p) ? true : parts.get(p)!] as [string, ConditionValue]),
          ...[...contexts].map(([axis, v]) => [`context:${axis}`, v] as [string, ConditionValue]),
        ]
        for (const { states, entries } of stateEntries) {
          const variables = new Map<string, ConditionValue>(base)
          for (const [k, v] of entries) variables.set(k, v)
          yield { props, contexts, parts, states, variables }
        }
      }
    }
  }
}

/**
 * A readable assignment label: enum property values, enumerated context values, present
 * enumerated parts and active states (local names). Fixed contexts are constant and reported in
 * the scope instead.
 */
export function describeAssignment(a: CanonicalAssignment, scope: EnumerationScope, labels: { noParts: string; noStates: string }): string {
  const contexts = scope.contexts.map((c) => local(a.contexts.get(c.axis)!))
  const parts = scope.parts.filter((p) => a.parts.get(p)).map(local).join("+") || labels.noParts
  const states = [...a.states].map(local).sort().join("+") || labels.noStates
  return [...a.props.values(), ...contexts, parts, states].join("/")
}

function product(lists: string[][]): string[][] {
  return lists.reduce<string[][]>((acc, values) => acc.flatMap((prefix) => values.map((v) => [...prefix, v])), [[]])
}
