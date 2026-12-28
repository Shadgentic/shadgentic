// Shared static code parity (ADR S6-4): canonical enumeration, contract winner selection through
// the validation condition engine, token resolution, value and dependency comparison, diagnostic
// grouping and report counts. Pure: component adapters supply code evaluation; filesystem and
// upstream loading stay outside. Value equivalence and dependency equivalence stay separate.

import { componentConditions, type Clause, type ComponentConditions } from "@shadgentic/validation"
import {
  buildModel,
  compareValues,
  createResolver,
  resolveConfiguration,
  round6,
  serializeResolved,
  type Resolution,
  type ResolvedValue,
} from "@shadgentic/tokens"
import type { CssVal, Evaluated } from "../code/values.ts"
import type { EvaluationStats } from "../code/button-code.ts"
import { assignmentsOf, describeAssignment, enumerationScope, type CanonicalAssignment, type EnumerationScope } from "./enumeration.ts"

type Obj = Record<string, any>

export interface Issue {
  part: string
  property: string
  value: string
  dependency?: string
  side?: "contract" | "code"
  contract?: string
  code?: unknown
  details?: unknown
  note?: string
  assignments: number
  examples: string[]
}

const TRANSPARENT: ResolvedValue = { type: "color", color: { space: "srgb", components: [0, 0, 0], alpha: 0 } }

function codeValue(v: CssVal, property: string, fontSizePx: number | undefined): ResolvedValue | { keyword: string } | undefined {
  if (v.kind === "color") return { type: "color", color: v.color }
  if (v.kind === "length") return { type: "dimension", dimension: { value: v.px, unit: "px" } }
  if (v.kind === "percent") return { type: "number", number: v.p }
  if (v.kind === "keyword") return { keyword: v.k }
  if (property === "font-weight") return { type: "fontWeight", fontWeight: v.n }
  // Unitless line-height multiplies the element's font size.
  if (property === "line-height") return fontSizePx === undefined ? undefined : { type: "dimension", dimension: { value: v.n * fontSizePx, unit: "px" } }
  return { type: "number", number: v.n }
}

/** Canonical resolvers per color mode, with memoization, and transitive dependency closure. */
export function canonicalResolution(configuration: Obj, tokenSets: Obj[]) {
  const model = buildModel([configuration as never], tokenSets as never)
  const resolvers = Object.fromEntries(
    (["light", "dark"] as const).map((mode) => {
      const c = resolveConfiguration(model, "sg.config.canonical", { "sg.config.axis.color-mode": `sg.config.color-mode.${mode}` })
      if (!c.ok) throw new Error("canonical configuration does not resolve")
      const r = createResolver(model, c.selection)
      const cache = new Map<string, Resolution>()
      return [mode, (id: string) => cache.get(id) ?? (cache.set(id, r.resolve(id)), cache.get(id)!)]
    }),
  ) as Record<"light" | "dark", (id: string) => Resolution>
  const closure = (mode: "light" | "dark", id: string) => {
    const seen = new Set<string>()
    const visit = (t: string) => {
      if (seen.has(t)) return
      seen.add(t)
      for (const d of resolvers[mode](t).dependencies) visit(d)
    }
    visit(id)
    return seen
  }
  const selection = (mode: "light" | "dark") => {
    const c = resolveConfiguration(model, "sg.config.canonical", { "sg.config.axis.color-mode": `sg.config.color-mode.${mode}` })
    if (!c.ok) throw new Error("canonical configuration does not resolve")
    return c.selection
  }
  return { model, resolvers: Object.assign(resolvers, { selection }), closure }
}

export interface CodeComparisonContext {
  resolvers: Record<"light" | "dark", (id: string) => Resolution>
  closure: (mode: "light" | "dark", id: string) => Set<string>
  tokenOfCss: ReadonlyMap<string, string>
}

const UNSET_LENGTH = /^(padding|margin|gap$|column-gap$|row-gap$|radius$|ring-width$|border(-[a-z]+)*-width$)/

/**
 * Whether a resolved token value is what a property has when the code does not set it: no
 * spacing, border, ring or radius (0), a transparent fill, border or ring, full opacity, and the
 * values inherited from the document (normal weight; preflight's 1.5 line height).
 */
export function isUnsetValue(property: string, v: ResolvedValue): boolean {
  if (v.type === "dimension") return UNSET_LENGTH.test(property) && v.dimension.value === 0
  if (v.type === "color") return (property === "background-color" || property === "border-color" || property === "ring-color") && v.color.alpha === 0
  if (v.type === "number") return (property === "opacity" && v.number === 100) || (property === "line-height" && v.number === 1.5)
  if (v.type === "fontWeight") return property === "font-weight" && v.fontWeight === 400
  return false
}

/** Compares one property of the code against the contract winner. Undefined when neither side sets it. */
export function compareCodeProperty(
  ctx: CodeComparisonContext,
  winner: Obj | undefined,
  ev: Evaluated | undefined,
  mode: "light" | "dark",
  property: string,
  fontSizePx: number | undefined,
): { value: string; dependency?: string; detail: Obj } | undefined {
  if (!winner && !ev) return undefined
  const codeExpr = ev ? { refs: ev.refs, ops: ev.ops } : undefined
  if (!winner) return { value: "not-represented", detail: { side: "contract", code: ev?.error ?? codeExpr } }
  const contractLabel = winner.token ?? `keyword:${winner.keyword}`
  // Inheritance is explicit in the contract; the implementation inherits by not setting the property.
  if (winner.keyword === "inherit") {
    return ev
      ? { value: "mismatch", detail: { contract: contractLabel, code: codeExpr, note: "the implementation sets a value where the contract inherits" } }
      : { value: "inheritance", detail: { contract: contractLabel } }
  }
  if (!ev) {
    // A part a style doesn't draw: the code sets nothing, and the contract's token holds the value the property then has.
    const r = winner.token ? ctx.resolvers[mode](winner.token) : undefined
    if (r?.status === "resolved" && isUnsetValue(property, r.value)) return { value: "match-by-value", detail: { contract: contractLabel, note: "the implementation does not set this property; the token holds the value it then has" } }
    return { value: "not-represented", detail: { side: "code", contract: contractLabel, note: "the implementation does not set this property (inherited or initial value)" } }
  }
  if (ev.error || !ev.value) return { value: "unverified", detail: { contract: contractLabel, code: ev.error } }
  let expected: ResolvedValue | { keyword: string }
  if (winner.keyword) expected = winner.keyword === "transparent" ? TRANSPARENT : { keyword: winner.keyword }
  else {
    const r = ctx.resolvers[mode](winner.token)
    if (r.status !== "resolved") return { value: "unverified", detail: { contract: contractLabel, code: "contract token unresolved" } }
    expected = r.value
  }
  // A ratio token (leading-snug) is compared as the ratio itself, not as px of one font size.
  const ratio = ev.value.kind === "number" && property === "line-height" && "type" in expected && expected.type === "number"
  const cv = ratio ? { type: "number" as const, number: (ev.value as { n: number }).n } : codeValue(ev.value, property, fontSizePx)
  if (!cv) return { value: "unverified", detail: { contract: contractLabel, code: "line-height without font size" } }
  let status: string
  let details: Obj | undefined
  if ("keyword" in expected || "keyword" in cv) {
    const same = "keyword" in expected && "keyword" in cv && expected.keyword === cv.keyword
    status = same ? "match-by-value" : "mismatch"
    if (!same) details = { contractValue: "keyword" in expected ? expected.keyword : serializeResolved(expected), codeValue: "keyword" in cv ? cv.keyword : serializeResolved(cv) }
  } else {
    const r = compareValues(cv, expected)
    status = r.status === "match" ? "match-by-value" : r.status === "mismatch" ? "mismatch" : "unverified"
    if (r.status !== "match") details = { contractValue: serializeResolved(expected), codeValue: serializeResolved(cv), ...(r.status === "incomparable" ? { reason: r.reason } : { delta: r.details }) }
  }
  // Dependency: the canonical tokens the code references versus the contract token's chain.
  let dep: string | undefined
  if (winner.token) {
    const chain = ctx.closure(mode, winner.token)
    const refs = ev.refs.map((r) => ctx.tokenOfCss.get(r))
    if (!ev.refs.length) dep = "unbound-raw"
    else if (refs.some((t) => t === undefined)) dep = "not-represented"
    else if (refs.some((t) => !chain.has(t!))) dep = "different-reference"
    else if (ev.ops.includes("min") || ev.ops.includes("max")) dep = "different-structure"
    else dep = "match-by-reference"
  }
  return { value: status, dependency: dep, detail: { contract: contractLabel, code: codeExpr, ...(details ? { details: roundDeep(details) } : {}) } }
}

/**
 * `compareCodeProperty` memoized for one execution. A comparison depends only on the contract
 * winner, the evaluated code value (by identity, so equal values with different references or
 * operations stay distinct), color mode, property and font size.
 */
export function memoizedComparison(context: CodeComparisonContext, stats?: { uniqueComparisons: number }) {
  type Result = ReturnType<typeof compareCodeProperty>
  const compared = new Map<Obj | undefined, Map<Evaluated | undefined, Map<string, Map<string, Map<number | undefined, Result>>>>>()
  const level = <K, V>(m: Map<K, V>, k: K, make: () => V) => m.get(k) ?? (m.set(k, make()), m.get(k)!)
  return (winner: Obj | undefined, ev: Evaluated | undefined, mode: "light" | "dark", property: string, fontSizePx: number | undefined): Result => {
    const byFont = level(level(level(level(compared, winner, () => new Map()), ev, () => new Map()), mode, () => new Map()), property, () => new Map())
    if (!byFont.has(fontSizePx)) {
      if (stats) stats.uniqueComparisons++
      byFont.set(fontSizePx, compareCodeProperty(context, winner, ev, mode, property, fontSizePx))
    }
    return byFont.get(fontSizePx)
  }
}

/** Evaluation counts of one parity execution (diagnostics and benchmarks; never in the report). */
export interface ParityStats extends EvaluationStats {
  assignments: number
  comparisons: number
  uniqueComparisons: number
}

export function sortKeys(o: Record<string, number>) {
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))
}

function roundDeep(o: unknown): unknown {
  if (typeof o === "number") return round6(o)
  if (Array.isArray(o)) return o.map(roundDeep)
  if (o && typeof o === "object") return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, roundDeep(v)]))
  return o
}


/** What a component contributes to shared code parity; canonical and platform data stay in contracts and bindings. */
export interface CodeParityAdapter {
  /** Compared part and property pairs, in comparison order. */
  properties: readonly (readonly [string, string])[]
  /** Labels for assignments without present parts or active states. */
  labels: { noParts: string; noStates: string }
  /** Code values (`part|property`) of one assignment: the uncached reference. */
  code(a: CanonicalAssignment): ReadonlyMap<string, Evaluated | undefined>
  /** A memoized evaluator for one execution, equal to `code` for every assignment. */
  evaluator(stats?: EvaluationStats): (a: CanonicalAssignment) => ReadonlyMap<string, Evaluated | undefined>
  /** Whether a pair is compared in an assignment (for example an absent part's properties); default all. */
  applies?(a: CanonicalAssignment, part: string, property: string): boolean
}

export interface CodeParityInput {
  component: Obj
  configuration: Obj
  tokenSets: Obj[]
  codeBinding: Obj
}

export interface CompiledBinding {
  binding: Obj
  /** DNF of `when`; undefined when unconditional. */
  clauses?: Clause[]
}

/** Token bindings with compiled conditions, in contract order. */
export function compileBindings(component: Obj, conditions: ComponentConditions): CompiledBinding[] {
  return ((component.tokenBindings ?? []) as Obj[]).map((binding) => (binding.when ? { binding, clauses: conditions.compile(binding.when) } : { binding }))
}

/**
 * The highest-priority binding for a part and property whose condition holds, if any. Ties keep
 * contract order (stable sort). This is the uncached reference selection.
 */
export function referenceWinner(compiled: readonly CompiledBinding[], conditions: ComponentConditions, a: CanonicalAssignment, part: string, property: string): Obj | undefined {
  return compiled
    .filter((c) => c.binding.part === part && c.binding.property === property && (!c.clauses || conditions.holds(c.clauses, a.variables)))
    .sort((x, y) => y.binding.priority - x.binding.priority)[0]?.binding
}

/**
 * Per compared pair (by index), the bindings stably sorted by priority with their conditions as
 * predicates over the scope's variables: the first that holds is `referenceWinner`'s choice.
 */
export function rankedWinners(compiled: readonly CompiledBinding[], conditions: ComponentConditions, properties: readonly (readonly [string, string])[], variables: ReadonlySet<string>) {
  const ranked = properties.map(([part, property]) =>
    compiled
      .filter((c) => c.binding.part === part && c.binding.property === property)
      .sort((x, y) => y.binding.priority - x.binding.priority)
      .map((c) => ({ binding: c.binding, holds: c.clauses ? conditions.predicate(c.clauses, variables) : () => true })),
  )
  return (a: CanonicalAssignment, index: number): Obj | undefined => {
    for (const c of ranked[index]!) if (c.holds(a.variables)) return c.binding
    return undefined
  }
}

const COLOR_MODE = "sg.config.axis.color-mode"

/**
 * Evaluates every assignment of the component's enumeration scope (the adapter is created for
 * that scope). `memoize` (default) reuses
 * evaluations within this execution only when every relevant input is equal; `memoize: false`
 * is the uncached reference path. Both produce identical results.
 */
export function evaluateCodeParity(input: CodeParityInput, adapterFor: (scope: EnumerationScope) => CodeParityAdapter, options: { memoize?: boolean; stats?: ParityStats; fixedProps?: { id: string; value: string; reason: string }[]; fixedParts?: { id: string; reason: string }[] } = {}) {
  const memoize = options.memoize ?? true
  const stats = options.stats
  const { component } = input
  const scope: EnumerationScope = enumerationScope(component, input.configuration, input.codeBinding, options.fixedProps, options.fixedParts)
  if (!scope.contexts.some((c) => c.axis === COLOR_MODE)) throw new Error(`${component.id}: code parity needs the color-mode context realized by ${input.codeBinding.id}.`)
  const root = ((component.parts ?? []) as Obj[]).find((p) => p.cardinality === "1")?.id as string | undefined
  if (!root) throw new Error(`${component.id}: code parity needs a required root part.`)
  const adapter = adapterFor(scope)

  const { resolvers, closure } = canonicalResolution(input.configuration, input.tokenSets)
  const tokenOfCss = new Map<string, string>((input.codeBinding.tokens as Obj[]).map((m) => [m.transform.params.name as string, m.token as string]))
  const context: CodeComparisonContext = { resolvers, closure, tokenOfCss }
  const conditions = componentConditions(component, input.configuration)
  const compiled = compileBindings(component, conditions)

  const value: Record<string, number> = {}
  const dependency: Record<string, number> = {}
  const groups = new Map<string, { entry: Obj; count: number; examples: string[] }>()
  let assignments = 0
  let comparisons = 0

  // Group keys of memoized comparison results, per part (a result can serve several parts).
  const groupKeys = new WeakMap<Obj, Map<string, string>>()
  const record = (status: string, dep: string | undefined, a: CanonicalAssignment, part: string, property: string, detail: Obj) => {
    value[status] = (value[status] ?? 0) + 1
    if (dep) dependency[dep] = (dependency[dep] ?? 0) + 1
    comparisons++
    if ((status === "match-by-value" || status === "inheritance") && (dep === undefined || dep === "match-by-reference")) return
    let byPart = memoize ? groupKeys.get(detail) : undefined
    let key = byPart?.get(part)
    if (key === undefined) {
      key = JSON.stringify([part, property, status, dep, detail.contract, detail.code])
      if (memoize) {
        if (!byPart) groupKeys.set(detail, (byPart = new Map()))
        byPart.set(part, key)
      }
    }
    const g = groups.get(key) ?? { entry: { part, property, value: status, ...(dep ? { dependency: dep } : {}), ...detail }, count: 0, examples: [] }
    g.count++
    if (g.examples.length < 3) g.examples.push(describeAssignment(a, scope, adapter.labels))
    groups.set(key, g)
  }

  const evaluate = memoize ? adapter.evaluator(stats) : (a: CanonicalAssignment) => adapter.code(a)
  const ranked = memoize ? rankedWinners(compiled, conditions, adapter.properties, new Set(scope.variables)) : undefined
  // Reference path: bindings grouped by pair once; every call still evaluates and sorts them.
  const byPair = adapter.properties.map(([part, property]) => compiled.filter((c) => c.binding.part === part && c.binding.property === property))
  const winnerOf = (a: CanonicalAssignment, index: number, part: string, property: string) => (ranked ? ranked(a, index) : referenceWinner(byPair[index]!, conditions, a, part, property))
  const compareOnce = memoize ? memoizedComparison(context, stats) : (w: Obj | undefined, ev: Evaluated | undefined, mode: "light" | "dark", property: string, font: number | undefined) => compareCodeProperty(context, w, ev, mode, property, font)

  for (const a of assignmentsOf(component, scope)) {
    assignments++
    const mode = a.contexts.get(COLOR_MODE)!.slice("sg.config.color-mode.".length) as "light" | "dark"
    const code = evaluate(a)
    const sizeOf = (part: string) => {
      // A unitless line height resolves against the element's own font size (the root's when it has none).
      const fontSize = (code.get(`${part}|font-size`) ?? code.get(`${root}|font-size`))?.value
      return fontSize?.kind === "length" ? fontSize.px : undefined
    }
    for (let i = 0; i < adapter.properties.length; i++) {
      const [part, property] = adapter.properties[i]!
      if (adapter.applies && !adapter.applies(a, part, property)) continue
      const r = compareOnce(winnerOf(a, i, part, property), code.get(`${part}|${property}`), mode, property, sizeOf(part))
      if (r) record(r.value, r.dependency, a, part, property, r.detail)
    }
  }
  if (assignments !== scope.assignments) throw new Error(`${component.id}: enumerated ${assignments} assignments; the scope declares ${scope.assignments}.`)

  if (stats) {
    stats.assignments += assignments
    stats.comparisons += comparisons
  }
  const issues: Issue[] = [...groups.values()]
    .map((g) => ({ ...(g.entry as Omit<Issue, "assignments" | "examples">), assignments: g.count, examples: g.examples }))
    .sort((x, y) => (JSON.stringify([x.part, x.property, x.value, x.contract]) < JSON.stringify([y.part, y.property, y.value, y.contract]) ? -1 : 1))
  return { scope, assignments, comparisons, value: sortKeys(value), dependency: sortKeys(dependency), issues }
}
