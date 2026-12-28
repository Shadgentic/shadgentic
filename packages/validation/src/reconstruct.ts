// Forward mapping and reconstruction over public index entries (docs/specs/publication.md).
// Reconstruction derives canonical facts from a platform observation. It validates the
// observation type, domain and required context first, never guesses, and never treats
// unknown as false. Nothing here applies changes; it only describes what can be known.

import type { JsonValue } from "@shadgentic/contracts"
import type { IndexEntry, MappingIndex } from "./mapping-index.ts"

export type Value = string | boolean | number

/** The canonical member `ref` takes one of `values`. */
export interface Fact {
  ref: string
  values: Value[]
}

export type Observation = { value: JsonValue } | { base: string; opacity: number }

export type Reconstruction =
  | { status: "determined"; facts: Fact[]; applicability?: JsonValue }
  | { status: "partial"; facts: Fact[]; unknown: string[]; applicability?: JsonValue }
  | { status: "ambiguous"; candidates: Fact[][]; unknown: string[]; applicability?: JsonValue }
  | { status: "unknown"; reason: "missing-context" | "platform-only" | "content-not-specified" | "lossy-derivation" | "no-match" }
  | { status: "rejected"; reason: "invalid-observation" | "value-not-in-binding" }

export type Forward =
  | { status: "value"; observation: Observation }
  | { status: "not-represented" }
  | { status: "unspecified" }
  | { status: "unknown"; reason: "missing-context" }

type Obj = { [key: string]: JsonValue }

/** Public projections the reconstruction may rely on. Missing context is never guessed. */
export interface ReconstructionContext {
  /** Component contract projections by id (prop domains, derived states). */
  components?: ReadonlyMap<string, Obj>
  /** Token definitions by id (token graph), from token-set projections. */
  tokens?: ReadonlyMap<string, Obj>
  /** Platform-only options from the index. */
  platformOnly?: MappingIndex["platformOnly"]
}

const transformName = (e: IndexEntry) => ((e.transform as Obj).name as string)
const pairsOf = (e: IndexEntry) => ((e.values as Obj[] | undefined) ?? []) as { canonical: Value[]; platform: Value[]; preferred?: Value }[]
const contractOf = (ref: string) => ref.slice(0, ref.indexOf("#"))
const memberOf = (ref: string) => ref.slice(ref.indexOf("#") + 1)

function withApplicability<T extends Reconstruction>(entry: IndexEntry, r: T): T {
  return entry.when !== undefined && (r.status === "determined" || r.status === "partial" || r.status === "ambiguous")
    ? { ...r, applicability: entry.when }
    : r
}

interface StateInfo {
  ref: string
  derived?: { propRef: string; in: Value[]; domain: Value[] }
}

/** Resolves target states, or undefined when derived states need a component that is not in context. */
function statesOf(entry: IndexEntry, ctx: ReconstructionContext): StateInfo[] | undefined {
  const out: StateInfo[] = []
  for (const ref of entry.refs) {
    const component = ctx.components?.get(contractOf(ref))
    if (!component) return undefined
    const state = (component.states as Obj[] | undefined)?.find((s) => s.id === memberOf(ref))
    if (!state) return undefined
    const derivedFrom = state.derivedFrom as Obj | undefined
    if (!derivedFrom) out.push({ ref })
    else {
      const prop = (component.props as Obj[] | undefined)?.find((p) => p.id === derivedFrom.prop)
      const domain = prop?.type === "boolean" ? [true, false] : prop?.type === "enum" ? (prop.values as Value[]) : undefined
      if (!domain) return undefined
      out.push({ ref, derived: { propRef: `${contractOf(ref)}#${derivedFrom.prop as string}`, in: derivedFrom.in as Value[], domain } })
    }
  }
  return out
}

/** Facts for "state is active" (`active`) or "state is inactive" (`!active`). */
function stateFact(s: StateInfo, active: boolean): Fact {
  if (!s.derived) return { ref: s.ref, values: [active] }
  return { ref: s.derived.propRef, values: active ? [...s.derived.in] : s.derived.domain.filter((v) => !s.derived!.in.includes(v)) }
}

function propDomain(ref: string, ctx: ReconstructionContext): Value[] | "open" | undefined {
  const component = ctx.components?.get(contractOf(ref))
  if (!component) return undefined
  const prop = (component.props as Obj[] | undefined)?.find((p) => p.id === memberOf(ref))
  if (!prop) return undefined
  if (prop.type === "enum") return prop.values as Value[]
  if (prop.type === "boolean") return [true, false]
  return "open"
}

function observedTypeOk(entry: IndexEntry, observation: Observation): boolean {
  const name = transformName(entry)
  if (name === "alpha-as-opacity") {
    return "base" in observation && typeof observation.base === "string" && typeof observation.opacity === "number" && observation.opacity >= 0 && observation.opacity <= 1
  }
  if (!("value" in observation)) return false
  const v = observation.value
  const prop = entry.platformProperty
  if (prop) {
    if (prop.type === "BOOLEAN") return typeof v === "boolean"
    if (typeof v !== "string") return false
    return prop.type !== "VARIANT" || !prop.options || prop.options.includes(v)
  }
  const target = entry.target as Obj
  if (name === "selector" && ("state" in target || "part" in target)) return typeof v === "boolean"
  return typeof v === "string" || typeof v === "boolean" || typeof v === "number"
}

export function reconstruct(entry: IndexEntry, observation: Observation, ctx: ReconstructionContext = {}): Reconstruction {
  if (!observedTypeOk(entry, observation)) return { status: "rejected", reason: "invalid-observation" }
  const name = transformName(entry)
  const value = "value" in observation ? (observation.value as Value) : undefined
  const isPlatformOnly = () =>
    (ctx.platformOnly ?? []).some(
      (p) => p.binding === entry.binding && entry.refs.some((r) => contractOf(r) === p.contract) && p.property === entry.platformName && (p.option === undefined || p.option === value),
    )

  switch (name) {
    case "content-sample":
      return { status: "unknown", reason: "content-not-specified" }
    case "css-derived":
      return { status: "unknown", reason: "lossy-derivation" }
    case "variable":
    case "css-variable":
    case "css-ratio":
      return value === entry.platformName ? { status: "determined", facts: [{ ref: entry.refs[0]!, values: [true] }] } : { status: "rejected", reason: "value-not-in-binding" }
    case "alpha-as-opacity": {
      if (!ctx.tokens) return { status: "unknown", reason: "missing-context" }
      const { base, opacity } = observation as { base: string; opacity: number }
      const matches = [...ctx.tokens.values()]
        .filter((t) => {
          const derive = (t.value as Obj | undefined)?.derive as Obj | undefined
          const args = derive?.args as Obj[] | undefined
          return derive?.op === "alpha" && args?.[0]?.ref === base && args?.[1]?.number === opacity
        })
        .map((t) => t.id as string)
        .sort()
      if (matches.length === 0) return { status: "unknown", reason: "no-match" }
      if (matches.length > 1) return { status: "ambiguous", candidates: matches.map((m) => [{ ref: m, values: [true] }]), unknown: [] }
      return { status: "determined", facts: [{ ref: matches[0]!, values: [true] }] }
    }
    case "slot-as-boolean":
      return withApplicability(entry, { status: "determined", facts: [{ ref: entry.refs[0]!, values: [value!] }] })
    case "passthrough": {
      const domain = propDomain(entry.refs[0]!, ctx)
      if (domain === undefined) return { status: "unknown", reason: "missing-context" }
      if (domain !== "open" && !domain.includes(value!)) return { status: "rejected", reason: "invalid-observation" }
      return withApplicability(entry, { status: "determined", facts: [{ ref: entry.refs[0]!, values: [value!] }] })
    }
    case "state-as-variant": {
      const states = statesOf(entry, ctx)
      if (!states) return { status: "unknown", reason: "missing-context" }
      const params = (entry.transform as Obj).params as { precedence: string[]; rest: string }
      const byLocal = new Map(states.map((s) => [memberOf(s.ref), s]))
      if (value === params.rest) {
        // The rest value is shown only when no target state is active.
        return withApplicability(entry, { status: "determined", facts: states.map((s) => stateFact(s, false)) })
      }
      const pair = pairsOf(entry).find((p) => p.platform.includes(value!))
      if (!pair) return isPlatformOnly() ? { status: "unknown", reason: "platform-only" } : { status: "rejected", reason: "value-not-in-binding" }
      const candidates = pair.canonical.map((winner) => {
        const rank = params.precedence.indexOf(winner as string)
        // The winner is active; every state ranked higher is inactive (it would have won).
        return [stateFact(byLocal.get(winner as string)!, true), ...params.precedence.slice(0, rank).map((s) => stateFact(byLocal.get(s)!, false))]
      })
      const known = new Set(candidates.flat().map((f) => f.ref))
      const unknown = states.map((s) => (s.derived ? s.derived.propRef : s.ref)).filter((r) => !known.has(r)).sort()
      if (candidates.length > 1) return withApplicability(entry, { status: "ambiguous", candidates, unknown })
      return withApplicability(entry, unknown.length ? { status: "partial", facts: candidates[0]!, unknown } : { status: "determined", facts: candidates[0]! })
    }
    default: {
      // value-map, instance-swap, selector: decided by value pairs when present.
      const pairs = pairsOf(entry)
      if (pairs.length === 0) return withApplicability(entry, { status: "determined", facts: [{ ref: entry.refs[0]!, values: [value!] }] })
      const pair = pairs.find((p) => p.platform.includes(value!))
      if (!pair) return isPlatformOnly() ? { status: "unknown", reason: "platform-only" } : { status: "rejected", reason: "value-not-in-binding" }
      if (pair.canonical.length > 1) {
        return withApplicability(entry, { status: "ambiguous", candidates: pair.canonical.map((c) => [{ ref: entry.refs[0]!, values: [c] }]), unknown: [] })
      }
      return withApplicability(entry, { status: "determined", facts: [{ ref: entry.refs[0]!, values: [pair.canonical[0]!] }] })
    }
  }
}

/** Applies a mapping from canonical values (by full ref) to a platform observation. */
export function forward(entry: IndexEntry, assignment: ReadonlyMap<string, Value>, ctx: ReconstructionContext = {}): Forward {
  const name = transformName(entry)
  const ref = entry.refs[0]!
  switch (name) {
    case "content-sample":
    case "css-derived":
      return { status: "unspecified" }
    case "variable":
    case "css-variable":
    case "css-ratio":
      return { status: "value", observation: { value: entry.platformName } }
    case "alpha-as-opacity": {
      const token = ctx.tokens?.get(ref)
      const derive = (token?.value as Obj | undefined)?.derive as Obj | undefined
      const args = derive?.args as Obj[] | undefined
      if (!derive || derive.op !== "alpha") return { status: "unknown", reason: "missing-context" }
      return { status: "value", observation: { base: args![0]!.ref as string, opacity: args![1]!.number as number } }
    }
    case "state-as-variant": {
      const states = statesOf(entry, ctx)
      if (!states) return { status: "unknown", reason: "missing-context" }
      const params = (entry.transform as Obj).params as { precedence: string[]; rest: string }
      const active = (s: StateInfo) => (s.derived ? s.derived.in.includes(assignment.get(s.derived.propRef)!) : assignment.get(s.ref) === true)
      const byLocal = new Map(states.map((s) => [memberOf(s.ref), s]))
      const winner = params.precedence.find((s) => active(byLocal.get(s)!))
      if (winner === undefined) return { status: "value", observation: { value: params.rest } }
      const pair = pairsOf(entry).find((p) => p.canonical.includes(winner))
      return pair ? { status: "value", observation: { value: pair.preferred ?? pair.platform[0]! } } : { status: "not-represented" }
    }
    default: {
      const v = assignment.get(ref)
      if (v === undefined) return { status: "unknown", reason: "missing-context" }
      const pairs = pairsOf(entry)
      if (pairs.length === 0) return { status: "value", observation: { value: v } }
      const pair = pairs.find((p) => p.canonical.includes(v))
      return pair ? { status: "value", observation: { value: pair.platform.length > 1 ? pair.preferred! : pair.platform[0]! } } : { status: "not-represented" }
    }
  }
}
