// Condition engine (docs/specs/conditions.md). Conditions are normalized to disjunctive
// normal form over finite variable domains. All work is bounded by explicit limits; when a
// limit is exceeded the engine throws, and callers report an error instead of skipping.

export type Value = string | boolean

/** Variable key → allowed values. A clause holds when every listed variable takes an allowed value. */
export type Clause = ReadonlyMap<string, ReadonlySet<Value>>

export interface Limits {
  /** Maximum clauses in any normalized condition. */
  maxClauses: number
  /** Maximum assignments enumerated by one coverage or reachability check. */
  maxCombinations: number
}

export const DEFAULT_LIMITS: Limits = { maxClauses: 256, maxCombinations: 4096 }

export class LimitExceeded extends Error {
  limit: keyof Limits
  constructor(limit: keyof Limits, message: string) {
    super(message)
    this.limit = limit
  }
}

/** Normalized atom: a variable restricted to a subset of its domain. */
export interface Atom {
  key: string
  allowed: ReadonlySet<Value>
}

export type Normalizable =
  | { all: Normalizable[] }
  | { any: Normalizable[] }
  | { not: Normalizable }
  | { atom: Atom }

export type Domains = ReadonlyMap<string, readonly Value[]>

const TRUE: Clause[] = [new Map()]

export function toDnf(node: Normalizable, domains: Domains, limits: Limits): Clause[] {
  if ("atom" in node) return node.atom.allowed.size ? [new Map([[node.atom.key, node.atom.allowed]])] : []
  if ("any" in node) {
    const out: Clause[] = []
    for (const child of node.any) {
      out.push(...toDnf(child, domains, limits))
      cap(out.length, limits)
    }
    return out
  }
  if ("all" in node) {
    let acc = TRUE
    for (const child of node.all) acc = and(acc, toDnf(child, domains, limits), limits)
    return acc
  }
  return negate(toDnf(node.not, domains, limits), domains, limits)
}

function cap(n: number, limits: Limits) {
  if (n > limits.maxClauses) {
    throw new LimitExceeded("maxClauses", `Condition expands to more than ${limits.maxClauses} clauses.`)
  }
}

export function intersect(a: Clause, b: Clause): Clause | undefined {
  const out = new Map(a)
  for (const [k, set] of b) {
    const prior = out.get(k)
    if (!prior) out.set(k, set)
    else {
      const both = new Set([...prior].filter((v) => set.has(v)))
      if (both.size === 0) return undefined
      out.set(k, both)
    }
  }
  return out
}

function and(a: Clause[], b: Clause[], limits: Limits): Clause[] {
  const out: Clause[] = []
  for (const x of a)
    for (const y of b) {
      const m = intersect(x, y)
      if (m) {
        out.push(m)
        cap(out.length, limits)
      }
    }
  return out
}

function negate(clauses: Clause[], domains: Domains, limits: Limits): Clause[] {
  let acc = TRUE
  for (const c of clauses) {
    // not(k1∈S1 ∧ k2∈S2 …) = (k1∈D1∖S1) ∨ (k2∈D2∖S2) ∨ …
    const alternatives: Clause[] = []
    for (const [k, set] of c) {
      const complement = (domains.get(k) ?? []).filter((v) => !set.has(v))
      if (complement.length) alternatives.push(new Map([[k, new Set(complement)]]))
    }
    acc = and(acc, alternatives, limits)
    if (acc.length === 0) return []
  }
  return acc
}

/** A clause is impossible when it forces every member of a declared exclusion. */
export function forcesExclusion(c: Clause, exclusions: readonly Clause[]): boolean {
  return exclusions.some((ex) =>
    [...ex].every(([k, allowed]) => {
      const set = c.get(k)
      return set !== undefined && [...set].every((v) => allowed.has(v))
    }),
  )
}

export function satisfiable(c: Clause, exclusions: readonly Clause[]): boolean {
  return !forcesExclusion(c, exclusions)
}

export function overlaps(a: Clause, b: Clause, exclusions: readonly Clause[]): boolean {
  const m = intersect(a, b)
  return m !== undefined && satisfiable(m, exclusions)
}

export function matches(c: Clause, assignment: ReadonlyMap<string, Value>): boolean {
  for (const [k, set] of c) if (!set.has(assignment.get(k)!)) return false
  return true
}

export function keysOf(clauses: readonly Clause[]): string[] {
  return [...new Set(clauses.flatMap((c) => [...c.keys()]))].sort()
}

/**
 * Enumerates every assignment of `keys` over their domains (sorted, deterministic), skipping
 * assignments ruled out by exclusions. Throws when the product exceeds the limit, before
 * enumerating anything.
 */
export function* assignments(
  keys: readonly string[],
  domains: Domains,
  exclusions: readonly Clause[],
  limits: Limits,
): Generator<ReadonlyMap<string, Value>> {
  const doms = keys.map((k) => domains.get(k) ?? [])
  const total = doms.reduce((n, d) => n * d.length, 1)
  if (total > limits.maxCombinations) {
    throw new LimitExceeded("maxCombinations", `Check needs ${total} combinations; the limit is ${limits.maxCombinations}.`)
  }
  const idx = keys.map(() => 0)
  if (doms.some((d) => d.length === 0)) return
  while (true) {
    const a = new Map(keys.map((k, i) => [k, doms[i]![idx[i]!]!] as const))
    const asClause: Clause = new Map([...a].map(([k, v]) => [k, new Set([v])]))
    if (satisfiable(asClause, exclusions)) yield a
    let i = keys.length - 1
    while (i >= 0 && ++idx[i]! === doms[i]!.length) idx[i--] = 0
    if (i < 0) return
  }
}

export function describeAssignment(a: ReadonlyMap<string, Value>): string {
  return [...a].map(([k, v]) => `${k}=${String(v)}`).join(", ") || "(always)"
}
