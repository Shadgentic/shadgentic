// Static typing of derived token expressions. Semantics: docs/specs/token-expressions.md.
// Evaluation (actual values) is out of scope for 0.1 validation and arrives with the token
// resolver in Step 3; this module only proves expressions are well-typed.

import type { RuleContext, Token } from "../context.ts"

type TokenType = Token["type"]
type Unit = "px" | "rem" | "em" | "%"

export type StaticType =
  | { type: "dimension"; units: ReadonlySet<Unit> }
  | { type: Exclude<TokenType, "dimension"> }

type Operand = unknown
type Report = RuleContext["report"] | undefined

const ABSOLUTE = new Set<Unit>(["px", "rem"])

export function unitsCompatible(a: ReadonlySet<Unit>, b: ReadonlySet<Unit>): boolean {
  for (const x of a) for (const y of b) if (x !== y && !(ABSOLUTE.has(x) && ABSOLUTE.has(y))) return false
  return true
}

export class ExpressionTyper {
  private unitCache = new Map<string, ReadonlySet<Unit>>()
  private ctx: RuleContext
  constructor(ctx: RuleContext) {
    this.ctx = ctx
  }

  /** Units a dimension token can take across all its values; empty if unknown or cyclic. */
  unitsOfToken(id: string, visiting = new Set<string>()): ReadonlySet<Unit> {
    const cached = this.unitCache.get(id)
    if (cached) return cached
    const entry = this.ctx.tokens.get(id)
    if (!entry || entry.value.type !== "dimension" || visiting.has(id)) return new Set()
    visiting.add(id)
    const units = new Set<Unit>()
    const values = entry.value.value ? [entry.value.value] : (entry.value.values ?? []).map((v) => v.value)
    for (const v of values) {
      const t =
        "literal" in v
          ? this.typeOf(v.literal, undefined, "", "", visiting)
          : "alias" in v
            ? { type: "dimension" as const, units: this.unitsOfToken(v.alias, visiting) }
            : this.typeOf(v.derive, undefined, "", "", visiting)
      if (t?.type === "dimension") for (const u of t.units) units.add(u)
    }
    visiting.delete(id)
    this.unitCache.set(id, units)
    return units
  }

  /**
   * Infers the type of an operand. Reports problems through `report` when given; returns
   * undefined when the operand is ill-typed.
   */
  typeOf(
    operand: Operand,
    report: Report,
    path: string,
    pointer: string,
    visiting = new Set<string>(),
  ): StaticType | undefined {
    const o = operand as Record<string, unknown>
    if ("color" in o) return { type: "color" }
    if ("dimension" in o) return { type: "dimension", units: new Set([(o.dimension as { unit: Unit }).unit]) }
    if ("number" in o) return { type: "number" }
    if ("string" in o) return { type: "string" }
    if ("fontFamily" in o) return { type: "fontFamily" }
    if ("fontWeight" in o) return { type: "fontWeight" }
    if ("keyword" in o) return { type: "color" }
    if ("ref" in o) {
      const id = o.ref as string
      const target = this.ctx.tokens.get(id)
      if (!target) {
        report?.({ code: "SG-T001", path, pointer: `${pointer}/ref`, message: `Unknown token "${id}".` })
        return undefined
      }
      return target.value.type === "dimension"
        ? { type: "dimension", units: this.unitsOfToken(id, visiting) }
        : { type: target.value.type }
    }
    return this.typeOfExpression(o as { op: string; args: Operand[] }, report, path, pointer, visiting)
  }

  private typeOfExpression(
    e: { op: string; args: Operand[] },
    report: Report,
    path: string,
    pointer: string,
    visiting: Set<string>,
  ): StaticType | undefined {
    const arity = e.op === "color-mix" ? 3 : 2
    if (e.args.length !== arity) {
      report?.({
        code: "SG-X001",
        path,
        pointer: `${pointer}/args`,
        expected: String(arity),
        observed: String(e.args.length),
        message: `"${e.op}" takes ${arity} operands.`,
      })
      return undefined
    }
    const types = e.args.map((a, i) => this.typeOf(a, report, path, `${pointer}/args/${i}`, visiting))
    if (types.some((t) => t === undefined)) return undefined
    const t = types as StaticType[]

    const expect = (i: number, allowed: StaticType["type"][]): boolean => {
      if (allowed.includes(t[i]!.type)) return true
      report?.({
        code: "SG-X002",
        path,
        pointer: `${pointer}/args/${i}`,
        expected: allowed.join(" | "),
        observed: t[i]!.type,
        message: `Operand ${i} of "${e.op}" must be ${allowed.join(" or ")}.`,
      })
      return false
    }
    const fraction = (i: number): boolean => {
      const lit = e.args[i] as { number?: number }
      if (typeof lit.number === "number" && (lit.number < 0 || lit.number > 1)) {
        report?.({
          code: "SG-X005",
          path,
          pointer: `${pointer}/args/${i}/number`,
          expected: "0 ≤ n ≤ 1",
          observed: String(lit.number),
          message: `Operand ${i} of "${e.op}" must be between 0 and 1.`,
        })
        return false
      }
      return true
    }

    switch (e.op) {
      case "alpha":
        return expect(0, ["color"]) && expect(1, ["number"]) && fraction(1) ? { type: "color" } : undefined
      case "color-mix":
        return expect(0, ["color"]) && expect(1, ["color"]) && expect(2, ["number"]) && fraction(2)
          ? { type: "color" }
          : undefined
      case "multiply":
        return expect(0, ["dimension", "number"]) && expect(1, ["number"]) ? t[0] : undefined
      default: {
        // add, min, max: two numbers, or two dimensions with compatible units.
        if (!expect(0, ["dimension", "number"]) || !expect(1, [t[0]!.type])) return undefined
        const [a, b] = t as [StaticType, StaticType]
        if (a.type === "dimension" && b.type === "dimension") {
          if (!unitsCompatible(a.units, b.units)) {
            report?.({
              code: "SG-X004",
              path,
              pointer: `${pointer}/args`,
              observed: [...a.units, ...b.units].join(", "),
              message: `"${e.op}" mixes incompatible units; only px and rem convert to each other.`,
            })
            return undefined
          }
          return { type: "dimension", units: new Set([...a.units, ...b.units]) }
        }
        return a
      }
    }
  }
}
