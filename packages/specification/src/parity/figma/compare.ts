// Comparison of one Figma observation with the canonical contract winner (ADR S6-14). Value,
// dependency, approximation (approved srgb-clip mappings and their deviations) and the
// not-represented, unsupported, inheritance and unverified outcomes stay distinct. Visual
// similarity never implies equivalence: values are resolved through the variable snapshot and
// compared by the token engine's tolerances.

import { clampToSrgb, compareValues, round6, serializeResolved, type ResolvedValue } from "@shadgentic/tokens"
import { figmaResolver, type FigmaResolved } from "../../figma-resolve.ts"
import { tokenId } from "../../import.ts"
import type { Snapshot } from "@shadgentic/tokens"
import { canonicalResolution } from "../code-parity.ts"

type Obj = Record<string, any>

/** One property as Figma represents it in a variant. */
export interface FigmaValue {
  /** Variables in composition order ("Collection/name"); empty for an unbound literal. */
  variables: string[]
  /** A literal used when there is no variable, or the composed literal parts. */
  literal?: number | number[] | string
  kind: "color" | "dimension" | "number" | "keyword"
  /** Composite values add several variables (for example frame padding plus a label inset). */
  composite?: boolean
  /** A percent line height as the ratio of the font size it is (137.5% is 1.375). */
  ratio?: number
  /** A px line height's font size: the px a contract ratio resolves to on this layer. */
  fontSize?: number
}

export interface FigmaComparisonInput {
  configuration: Obj
  tokenSets: Obj[]
  figmaBinding: Obj
  variables: Snapshot
}

export const variableToken = (ref: string) => {
  const i = ref.indexOf("/")
  return tokenId(ref.slice(0, i), ref.slice(i + 1))
}

const TRANSPARENT: ResolvedValue = { type: "color", color: { space: "srgb", components: [0, 0, 0], alpha: 0 } }

/**
 * Resolvers for both color modes (canonical and Figma, the Figma modes derived from the binding's
 * mode mappings) and the comparison of one observation. `unsupported` names properties Figma
 * cannot express, with the reason reported when the observation is absent.
 */
export function figmaComparator(input: FigmaComparisonInput, unsupported: Readonly<Record<string, string>>) {
  const { resolvers, closure } = canonicalResolution(input.configuration, input.tokenSets)
  const modeTitle = new Map<string, { collection: string; mode: string }>()
  for (const m of input.figmaBinding.modes as Obj[]) for (const [value, title] of Object.entries(m.values as Record<string, string>)) modeTitle.set(value, { collection: m.collection, mode: title })
  const figmaModes = Object.fromEntries(
    (["light", "dark"] as const).map((mode) => {
      const selection = resolvers.selection(mode)
      const modes: Record<string, string> = {}
      for (const value of selection.values()) {
        const t = modeTitle.get(value)
        if (t) modes[t.collection] = t.mode
      }
      return [mode, figmaResolver(input.variables, modes)]
    }),
  ) as Record<"light" | "dark", ReturnType<typeof figmaResolver>>
  const mappings = new Map((input.figmaBinding.variables as Obj[]).map((m) => [m.token as string, m]))
  const deviations = new Map((input.figmaBinding.deviations as Obj[]).map((d) => [d.id as string, d]))

  const figmaResolved = (fv: FigmaValue, mode: "light" | "dark", property: string): ResolvedValue | { keyword: string } | undefined => {
    if (fv.kind === "keyword") return { keyword: fv.literal as string }
    const parts: (FigmaResolved | number | number[])[] = fv.variables.length ? fv.variables.map((v) => figmaModes[mode](v.slice(0, v.indexOf("/")), v.slice(v.indexOf("/") + 1))) : [fv.literal as number | number[]]
    if (fv.composite && !fv.variables.length) parts.splice(0, 1, ...(fv.literal as number[]))
    if (fv.kind === "color") {
      const c = parts[0] as FigmaResolved | number[]
      const rgba = Array.isArray(c) ? c : "color" in c ? c.color : undefined
      return rgba ? { type: "color", color: { space: "srgb", components: [rgba[0]!, rgba[1]!, rgba[2]!], alpha: rgba[3]! } } : undefined
    }
    const numbers = parts.map((p) => (typeof p === "number" ? p : !Array.isArray(p) && "float" in p ? p.float : NaN))
    if (numbers.some(Number.isNaN)) return undefined
    const sum = numbers.reduce((x, y) => x + y, 0)
    if (property === "font-weight") return { type: "fontWeight", fontWeight: sum }
    return fv.kind === "number" ? { type: "number", number: sum } : { type: "dimension", dimension: { value: sum, unit: "px" } }
  }

  /** Compares one observation with the contract winner. Undefined when neither side has a value. */
  const compare = (winner: Obj | undefined, fv: FigmaValue | undefined, mode: "light" | "dark", property: string) => {
    const contract = winner ? (winner.token ?? `keyword:${winner.keyword}`) : undefined
    const figmaRef = fv?.variables.join(" + ")
    if (!winner && !fv) return undefined
    if (!winner) return { value: "not-represented", side: "contract", figma: figmaRef || fv!.literal }
    if (unsupported[property] && !fv) return { value: "unsupported", contract, note: unsupported[property] }
    if (winner.keyword === "inherit") {
      return fv ? { value: "inheritance", contract, figma: figmaRef, note: "Figma has no inheritance; the variant binds a contextual default." } : { value: "inheritance", contract }
    }
    if (!fv) return { value: "not-represented", side: "figma", contract }
    const figmaValue = figmaResolved(fv, mode, property)
    let expected: ResolvedValue | { keyword: string } | undefined
    if (winner.keyword) expected = winner.keyword === "transparent" ? TRANSPARENT : { keyword: winner.keyword }
    else {
      const r = resolvers[mode](winner.token)
      expected = r.status === "resolved" ? r.value : undefined
    }
    if (!figmaValue || !expected) return { value: "unverified", contract, figma: figmaRef }
    // A named line height (leading-snug) is a ratio of the font size. Figma can't bind a variable to
    // a percent line height, so the layer's percent is compared with the ratio and no reference is expected.
    if ("type" in expected && expected.type === "number" && property === "line-height") {
      if (fv.ratio === undefined) {
        // A px line height: the ratio at the layer's font size (the font size is compared on its own).
        if (fv.fontSize === undefined || !("type" in figmaValue) || figmaValue.type !== "dimension") return { value: "mismatch", contract, figma: figmaRef || "literal", details: { reason: "The contract binds a ratio of the font size; the layer's line height has no font size to resolve it." } }
        const px: ResolvedValue = { type: "dimension", dimension: { value: fv.fontSize * expected.number, unit: "px" } }
        const r = compareValues(figmaValue, px)
        return r.status === "match" ? { value: "match-by-value", contract, figma: figmaRef || "literal" } : { value: "mismatch", contract, figma: figmaRef || "literal", details: roundDeep({ contractValue: serializeResolved(px), figmaValue: serializeResolved(figmaValue), ...(r.status === "incomparable" ? { reason: r.reason } : { delta: r.details }) }) }
      }
      const r = compareValues({ type: "number", number: fv.ratio }, expected)
      return r.status === "match" ? { value: "match-by-value", contract, figma: `${round6(fv.ratio * 100)}%` } : { value: "mismatch", contract, figma: `${round6(fv.ratio * 100)}%`, details: roundDeep({ contractValue: serializeResolved(expected), figmaValue: fv.ratio }) }
    }
    // Dependency: the Figma variable(s) against the contract token.
    let dependency: string | undefined
    if (winner.token) {
      const tokens = fv.variables.map(variableToken)
      const chain = closure(mode, winner.token)
      if (!tokens.length) dependency = "unbound-raw"
      else if (fv.composite && tokens.length > 1) dependency = "different-structure"
      else if (tokens.every((t) => chain.has(t) || closure(mode, t).has(winner.token))) dependency = "match-by-reference"
      else dependency = "different-reference"
    }
    if ("keyword" in expected || "keyword" in figmaValue) {
      const same = "keyword" in expected && "keyword" in figmaValue && expected.keyword === figmaValue.keyword
      return { value: same ? "match-by-value" : "mismatch", contract, figma: figmaRef || fv.literal, dependency }
    }
    const r = compareValues(figmaValue, expected)
    if (r.status === "match") return { value: "match-by-value", contract, figma: figmaRef || "literal", dependency }
    if (expected.type === "color" && figmaValue.type === "color") {
      const clipped = compareValues(figmaValue, { type: "color", color: clampToSrgb(expected.color).color })
      if (clipped.status === "match") {
        const via = fv.variables.flatMap((v) => [...closure(mode, variableToken(v))]).filter((t) => mappings.get(t)?.transform.name === "srgb-clip")
        const statuses = [...new Set(via.map((t) => deviations.get(mappings.get(t)!.deviation)?.status ?? "missing"))]
        if (via.length) {
          return { value: statuses.every((s) => s === "approved") ? "approximation" : "approximation-pending", contract, figma: figmaRef, dependency, note: "srgb-clip" }
        }
      }
    }
    return {
      value: "mismatch",
      contract,
      figma: figmaRef || "literal",
      dependency,
      details: roundDeep({ contractValue: serializeResolved(expected), figmaValue: serializeResolved(figmaValue), ...(r.status === "incomparable" ? { reason: r.reason } : { delta: r.details }) }),
    }
  }
  return { compare, resolvers, closure }
}

function roundDeep(o: unknown): unknown {
  if (typeof o === "number") return round6(o)
  if (Array.isArray(o)) return o.map(roundDeep)
  if (o && typeof o === "object") return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, roundDeep(v)]))
  return o
}
