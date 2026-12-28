// Shared static Figma parity (ADR S6-14): observations decoded through the Figma binding,
// contract winners from the validation condition engine, comparison of each observed property,
// diagnostic grouping and counts. Pure: capture, normalization and file loading stay outside.
// Component adapters supply only how a property is read from a variant's layers and which
// properties apply to a variant.

import { componentConditions, type ComponentConditions } from "@shadgentic/validation"
import { compileBindings, sortKeys, type CompiledBinding } from "../code-parity.ts"
import { figmaComparator, type FigmaValue } from "./compare.ts"
import { describeObservation, figmaObservations, type FigmaSet, type Observation, type ObservationOptions } from "./observations.ts"
import type { Snapshot } from "@shadgentic/tokens"

type Obj = Record<string, any>

export interface FigmaParityAdapter extends ObservationOptions {
  /** Compared part and property pairs, in comparison order. */
  properties: readonly (readonly [string, string])[]
  /** Properties Figma cannot express, with the reason. */
  unsupported: Readonly<Record<string, string>>
  labels: { noParts: string; noStates: string }
  /** How Figma represents one property in an observed variant; undefined when it has no value. */
  observe(o: Observation, part: string, property: string): FigmaValue | undefined
  /** Whether a property is compared for an observation, counted as not applicable, or skipped (part absent). */
  applicability(o: Observation, part: string, property: string): "compare" | "not-applicable" | "skip"
}

export interface FigmaParityInput {
  component: Obj
  configuration: Obj
  tokenSets: Obj[]
  figmaBinding: Obj
  variables: Snapshot
  sets: FigmaSet[]
}

export interface FigmaIssue {
  part: string
  property: string
  value: string
  dependency?: string
  side?: string
  contract?: string
  figma?: unknown
  note?: string
  details?: unknown
  assignments: number
  examples: string[]
}

const COLOR_MODE = "sg.config.axis.color-mode"
const AMBIGUOUS = { value: "unverified", note: "The contract winner depends on variables this component set does not represent." }

/**
 * Winner selection per compared pair over one set's variables: bindings in priority order (ties in
 * contract order), each a predicate, or ambiguous when its condition uses a variable the set does
 * not define. An ambiguous candidate reached before a holding one leaves the winner undetermined.
 */
function figmaWinners(compiled: readonly CompiledBinding[], conditions: ComponentConditions, properties: readonly (readonly [string, string])[], variables: ReadonlySet<string>) {
  const ranked = properties.map(([part, property]) =>
    compiled
      .filter((c) => c.binding.part === part && c.binding.property === property)
      .sort((x, y) => y.binding.priority - x.binding.priority)
      .map((c) => {
        if (!c.clauses) return { binding: c.binding, holds: () => true }
        try {
          return { binding: c.binding, holds: conditions.predicate(c.clauses, variables) }
        } catch {
          return { binding: c.binding, holds: undefined }
        }
      }),
  )
  return (variablesOf: ReadonlyMap<string, unknown>, index: number): Obj | undefined | typeof AMBIGUOUS => {
    for (const c of ranked[index]!) {
      if (!c.holds) return AMBIGUOUS
      if (c.holds(variablesOf as never)) return c.binding
    }
    return undefined
  }
}

export function evaluateFigmaParity(input: FigmaParityInput, adapter: FigmaParityAdapter) {
  const { component } = input
  const { observations, scope } = figmaObservations(component, input.configuration, input.figmaBinding, input.sets, adapter)
  if (!scope.modes.some((m) => m.axis === COLOR_MODE)) throw new Error(`${component.id}: Figma parity needs color mode realized by variable modes in ${input.figmaBinding.id}.`)
  const comparator = figmaComparator(input, adapter.unsupported)
  const conditions = componentConditions(component, input.configuration)
  const compiled = compileBindings(component, conditions)
  const winners = new WeakMap<readonly string[], ReturnType<typeof figmaWinners>>()
  const winnersFor = (o: Observation) => {
    let w = winners.get(o.variableKeys)
    if (!w) winners.set(o.variableKeys, (w = figmaWinners(compiled, conditions, adapter.properties, new Set(o.variableKeys))))
    return w
  }

  // Value deviations: a part's property Figma draws another way, recorded on its set with the
  // reason. A mismatch one covers reports the deviation, approved or pending, instead.
  const valueDeviations = new Map(
    input.sets.map((s) => [s.entry.set.name as string, ((s.entry.deviations ?? []) as Obj[]).filter((d) => d.property).map((d) => ({ d, when: d.when ? conditions.compile(d.when) : undefined }))]),
  )
  const deviationFor = (o: Observation, part: string, property: string) =>
    valueDeviations.get(o.set)?.find((x) => x.d.ref === part && x.d.property === property && (!x.when || conditions.holds(x.when, o.assignment.variables as never)))?.d

  const value: Record<string, number> = {}
  const dependency: Record<string, number> = {}
  const groups = new Map<string, { entry: Obj; count: number; examples: string[] }>()
  let comparisons = 0
  let notApplicable = 0
  for (const o of observations) {
    const mode = o.assignment.contexts.get(COLOR_MODE)!.slice("sg.config.color-mode.".length) as "light" | "dark"
    const winnerOf = winnersFor(o)
    for (let i = 0; i < adapter.properties.length; i++) {
      const [part, property] = adapter.properties[i]!
      const applies = adapter.applicability(o, part, property)
      if (applies === "skip") continue
      if (applies === "not-applicable") {
        notApplicable++
        continue
      }
      const winner = winnerOf(o.assignment.variables, i)
      let r: Obj | undefined = winner === AMBIGUOUS ? { ...AMBIGUOUS } : comparator.compare(winner, adapter.observe(o, part, property), mode, property)
      if (!r) continue
      if (r.value === "mismatch") {
        const d = deviationFor(o, part, property)
        if (d) r = { ...r, value: d.status === "approved" ? "deviation" : "deviation-pending", note: d.id }
      }
      comparisons++
      value[r.value] = (value[r.value] ?? 0) + 1
      if (r.dependency) dependency[r.dependency] = (dependency[r.dependency] ?? 0) + 1
      if (r.value === "match-by-value" && (!r.dependency || r.dependency === "match-by-reference")) continue
      const key = JSON.stringify([part, property, r])
      // Undefined fields (a keyword contract value has no dependency) are omitted, as JSON would.
      const g = groups.get(key) ?? { entry: { part, property, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) }, count: 0, examples: [] }
      g.count++
      if (g.examples.length < 3) g.examples.push(describeObservation(o, scope, adapter.labels))
      groups.set(key, g)
    }
  }
  const issues: FigmaIssue[] = [...groups.values()]
    .map((g) => ({ ...(g.entry as Omit<FigmaIssue, "assignments" | "examples">), assignments: g.count, examples: g.examples }))
    .sort((x, y) => (JSON.stringify([x.part, x.property, x.value, x.contract]) < JSON.stringify([y.part, y.property, y.value, y.contract]) ? -1 : 1))
  return { scope, observations, comparisons, notApplicable, value: sortKeys(value), dependency: sortKeys(dependency), issues, resolvers: comparator.resolvers, closure: comparator.closure }
}
