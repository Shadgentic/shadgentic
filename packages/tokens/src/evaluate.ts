// Token resolution and derived-expression evaluation for one resolved configuration
// (docs/specs/token-expressions.md). Pure and deterministic. A token that cannot be resolved
// returns diagnostics; no fallback value is ever substituted.

import { convert, type Color, type ColorSpace } from "./color.ts"
import { sortDiagnostics, type EvaluationDiagnostic } from "./diagnostics.ts"
import type { Token, TokenModel, TokenValue } from "./model.ts"
import { convertDimension, DEFAULT_DIMENSION_CONTEXT, type Dimension, type DimensionContext, type Unit } from "./units.ts"

export type ResolvedValue =
  | { type: "color"; color: Color }
  | { type: "dimension"; dimension: Dimension }
  | { type: "number"; number: number }
  | { type: "string"; string: string }
  | { type: "fontFamily"; fontFamily: string[] }
  | { type: "fontWeight"; fontWeight: number }

export type Resolution =
  | { status: "resolved"; value: ResolvedValue; dependencies: string[] }
  | { status: "unresolved"; diagnostics: EvaluationDiagnostic[]; dependencies: string[] }

export interface ResolverOptions {
  dimensions?: DimensionContext
}

type Expression = Extract<TokenValue, { derive: unknown }>["derive"]
type Operand = Expression["args"][number]

class Failure extends Error {
  diagnostics: EvaluationDiagnostic[]
  constructor(diagnostics: EvaluationDiagnostic[]) {
    super("unresolved")
    this.diagnostics = diagnostics
  }
}

/**
 * Creates a resolver for one complete selection (configuration axes plus runtime axes).
 * Results are memoized within the resolver; cycles are detected on the actual resolution path
 * of this selection, so a cycle that only exists in another configuration is not reported.
 */
export function createResolver(model: TokenModel, selection: ReadonlyMap<string, string>, options: ResolverOptions = {}) {
  const dimensions = options.dimensions ?? DEFAULT_DIMENSION_CONTEXT
  const memo = new Map<string, Resolution>()
  const stack: string[] = []

  const resolve = (id: string): Resolution => {
    const cached = memo.get(id)
    if (cached) return cached
    const at = stack.indexOf(id)
    if (at >= 0) {
      const cycle = stack.slice(at)
      const start = cycle.indexOf([...cycle].sort()[0]!)
      const canonical = [...cycle.slice(start), ...cycle.slice(0, start)]
      throw new Failure([{ code: "SG-E002", tokenId: canonical[0], message: `Reference cycle: ${[...canonical, canonical[0]].join(" -> ")}.` }])
    }
    const token = model.tokens.get(id)
    if (!token) return { status: "unresolved", diagnostics: [{ code: "SG-E001", tokenId: id, message: `Unknown token "${id}".` }], dependencies: [] }

    stack.push(id)
    const dependencies = new Set<string>()
    let result: Resolution
    try {
      const value = evaluateValue(token, selectValue(token), dependencies)
      if (value.type !== token.type) {
        throw new Failure([{ code: "SG-E005", tokenId: id, message: `Token "${id}" is ${token.type} but resolves to ${value.type}.` }])
      }
      result = { status: "resolved", value, dependencies: [...dependencies].sort() }
    } catch (e) {
      if (!(e instanceof Failure)) throw e
      result = { status: "unresolved", diagnostics: sortDiagnostics(e.diagnostics), dependencies: [...dependencies].sort() }
    }
    stack.pop()
    memo.set(id, result)
    return result
  }

  const selectValue = (token: Token): TokenValue => {
    const r = selectVariant(token, selection)
    if ("diagnostic" in r) throw new Failure([r.diagnostic])
    return r.value
  }

  const dependency = (id: string, tokenId: string, dependencies: Set<string>): ResolvedValue => {
    dependencies.add(id)
    const r = resolve(id)
    if (r.status === "unresolved") {
      throw new Failure([...r.diagnostics, { code: "SG-E012", tokenId, message: `Depends on unresolved token "${id}".` }])
    }
    return r.value
  }

  const evaluateValue = (token: Token, value: TokenValue, dependencies: Set<string>): ResolvedValue => {
    if ("alias" in value) return dependency(value.alias, token.id, dependencies)
    if ("literal" in value) return literal(value.literal as Operand, token.id)
    return evaluate(value.derive, token.id, dependencies)
  }

  const operand = (o: Operand, tokenId: string, dependencies: Set<string>): ResolvedValue => {
    if ("ref" in o) return dependency(o.ref, tokenId, dependencies)
    if ("keyword" in o) return { type: "color", color: { space: "srgb", components: [0, 0, 0], alpha: 0 } }
    if ("op" in o) return evaluate(o, tokenId, dependencies)
    return literal(o, tokenId)
  }

  const evaluate = (e: Expression, tokenId: string, dependencies: Set<string>): ResolvedValue => {
    const fail = (code: EvaluationDiagnostic["code"], message: string): never => {
      throw new Failure([{ code, tokenId, message }])
    }
    const arity = e.op === "color-mix" ? 3 : 2
    if (e.args.length !== arity) fail("SG-E006", `"${e.op}" takes ${arity} operands.`)
    const args = e.args.map((a) => operand(a, tokenId, dependencies))
    const want = <T extends ResolvedValue["type"]>(i: number, type: T) => {
      const v = args[i]!
      if (v.type !== type) fail("SG-E005", `Operand ${i} of "${e.op}" must be ${type}, got ${v.type}.`)
      return v as Extract<ResolvedValue, { type: T }>
    }
    const fraction = (i: number) => {
      const n = want(i, "number").number
      if (!(n >= 0 && n <= 1)) fail("SG-E009", `Operand ${i} of "${e.op}" must be between 0 and 1.`)
      return n
    }
    const finite = (v: ResolvedValue): ResolvedValue => {
      const numbers =
        v.type === "number" ? [v.number] : v.type === "dimension" ? [v.dimension.value] : v.type === "color" ? [...v.color.components.filter((x) => !Number.isNaN(x)), v.color.alpha] : []
      if (numbers.some((n) => !Number.isFinite(n))) fail("SG-E010", `"${e.op}" produced a non-finite result.`)
      return v
    }

    switch (e.op) {
      case "alpha": {
        const c = want(0, "color").color
        return finite({ type: "color", color: { ...c, alpha: c.alpha * fraction(1) } })
      }
      case "color-mix": {
        if (!e.space) fail("SG-E006", "color-mix needs an interpolation space.")
        return finite({ type: "color", color: mix(e.space as ColorSpace, want(0, "color").color, want(1, "color").color, fraction(2)) })
      }
      case "multiply": {
        const n = want(1, "number").number
        const a = args[0]!
        if (a.type === "number") return finite({ type: "number", number: a.number * n })
        if (a.type === "dimension") return finite({ type: "dimension", dimension: { value: a.dimension.value * n, unit: a.dimension.unit } })
        return fail("SG-E005", `Operand 0 of "multiply" must be dimension or number, got ${a.type}.`)
      }
      case "add":
      case "min":
      case "max": {
        const [a, b] = args as [ResolvedValue, ResolvedValue]
        const combine = (x: number, y: number) => (e.op === "add" ? x + y : e.op === "min" ? Math.min(x, y) : Math.max(x, y))
        if (a.type === "number" && b.type === "number") return finite({ type: "number", number: combine(a.number, b.number) })
        if (a.type === "dimension" && b.type === "dimension") {
          // The result takes the first operand's unit.
          const converted = convertDimension(b.dimension, a.dimension.unit, dimensions)
          if (!converted.ok) fail("SG-E007", `"${e.op}" needs a ${basisName(converted.unit)} to combine ${b.dimension.unit} with ${a.dimension.unit}.`)
          const y = (converted as { value: Dimension }).value.value
          return finite({ type: "dimension", dimension: { value: combine(a.dimension.value, y), unit: a.dimension.unit } })
        }
        return fail("SG-E005", `"${e.op}" needs two numbers or two dimensions, got ${a.type} and ${b.type}.`)
      }
      default:
        return fail("SG-E006", `Unsupported operator "${(e as { op: string }).op}".`)
    }
  }

  return {
    selection,
    /** Resolves one token; never throws for content errors. */
    resolve(id: string): Resolution {
      try {
        return resolve(id)
      } catch (e) {
        if (!(e instanceof Failure)) throw e
        stack.length = 0
        return { status: "unresolved", diagnostics: sortDiagnostics(e.diagnostics), dependencies: [] }
      }
    },
  }
}

/**
 * The value of a token under a selection: its single value, or the variant for the selected
 * value of its axis. The one implementation of variant selection, shared by the resolver and
 * by tools that display resolution paths.
 */
export function selectVariant(
  token: Token,
  selection: ReadonlyMap<string, string>,
): { value: TokenValue; axis?: string; axisValue?: string } | { diagnostic: EvaluationDiagnostic } {
  if (token.value) return { value: token.value }
  const axes = token.axes ?? []
  if (axes.length !== 1) return { diagnostic: { code: "SG-E006", tokenId: token.id, message: `Token "${token.id}" varies over ${axes.length} axes; resolution supports one.` } }
  const axis = axes[0]!
  const selected = selection.get(axis)
  if (selected === undefined) return { diagnostic: { code: "SG-E003", tokenId: token.id, message: `Axis "${axis}" has no selected value.` } }
  const variant = token.values?.find((v) => v.select[axis] === selected)
  if (!variant) return { diagnostic: { code: "SG-E004", tokenId: token.id, message: `No value of "${token.id}" for "${selected}".` } }
  return { value: variant.value, axis, axisValue: selected }
}

function basisName(unit: Unit): string {
  return unit === "em" ? "emBasisPx" : unit === "%" ? "percentBasisPx" : "rootFontSizePx"
}

function literal(o: Operand, tokenId: string): ResolvedValue {
  const l = o as unknown as Record<string, unknown>
  if ("color" in l) {
    const c = l.color as { space: "srgb" | "oklch"; components: [number, number, number]; alpha: number }
    return { type: "color", color: { space: c.space, components: [...c.components] as [number, number, number], alpha: c.alpha } }
  }
  if ("dimension" in l) return { type: "dimension", dimension: { ...(l.dimension as Dimension) } }
  if ("number" in l) return { type: "number", number: l.number as number }
  if ("string" in l) return { type: "string", string: l.string as string }
  if ("fontFamily" in l) return { type: "fontFamily", fontFamily: [...(l.fontFamily as string[])] }
  if ("fontWeight" in l) return { type: "fontWeight", fontWeight: l.fontWeight as number }
  throw new Failure([{ code: "SG-E006", tokenId, message: "Unsupported literal." }])
}

/**
 * CSS Color 5 color-mix: premultiplied interpolation in `space`; `p` is the weight of the first
 * color. OKLCH uses shorter-hue interpolation, and a missing hue takes the other color's hue.
 */
export function mix(space: ColorSpace, first: Color, second: Color, p: number): Color {
  const a = convert(first, space)
  const b = convert(second, space)
  const alpha = a.alpha * p + b.alpha * (1 - p)
  const polar = space === "oklch"
  let ha = polar ? a.components[2] : 0
  let hb = polar ? b.components[2] : 0
  if (polar) {
    if (Number.isNaN(ha)) ha = hb
    if (Number.isNaN(hb)) hb = ha
    if (!Number.isNaN(ha)) {
      if (hb - ha > 180) ha += 360
      else if (hb - ha < -180) hb += 360
    }
  }
  const premultiplied = (c: Color, i: number) => (polar && i === 2 ? c.components[i]! : c.components[i]! * c.alpha)
  const components = [0, 1, 2].map((i) => {
    if (polar && i === 2) return Number.isNaN(ha) ? Number.NaN : (((ha * p + hb * (1 - p)) % 360) + 360) % 360
    const v = premultiplied(a, i) * p + premultiplied(b, i) * (1 - p)
    // A fully transparent result has no meaningful color; report zeros rather than dividing by 0.
    return alpha === 0 ? 0 : v / alpha
  }) as [number, number, number]
  return { space, components, alpha }
}
