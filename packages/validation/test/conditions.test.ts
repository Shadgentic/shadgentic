import { describe, expect, it } from "vitest"
import {
  assignments,
  DEFAULT_LIMITS,
  LimitExceeded,
  matches,
  overlaps,
  toDnf,
  type Clause,
  type Normalizable,
  type Value,
} from "../src/conditions.ts"
import { satisfies } from "../src/rules/components.ts"

const domains = new Map<string, Value[]>([
  ["v", ["a", "b", "c"]],
  ["s", [true, false]],
  ["t", [true, false]],
])
const atom = (key: string, ...allowed: Value[]): Normalizable => ({ atom: { key, allowed: new Set(allowed) } })

/** Direct evaluation, independent of the DNF machinery. */
function evaluate(n: Normalizable, a: ReadonlyMap<string, Value>): boolean {
  if ("atom" in n) return n.atom.allowed.has(a.get(n.atom.key)!)
  if ("all" in n) return n.all.every((x) => evaluate(x, a))
  if ("any" in n) return n.any.some((x) => evaluate(x, a))
  return !evaluate(n.not, a)
}

/** Seeded linear congruential generator for reproducible random conditions. */
function rng(seed: number) {
  let x = seed
  return () => (x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
}

function randomCondition(next: () => number, depth: number): Normalizable {
  const r = next()
  if (depth === 0 || r < 0.35) {
    const key = ["v", "s", "t"][Math.floor(next() * 3)]!
    const dom = domains.get(key)!
    return atom(key, ...dom.filter(() => next() < 0.5))
  }
  const kids = Array.from({ length: 1 + Math.floor(next() * 3) }, () => randomCondition(next, depth - 1))
  return r < 0.6 ? { all: kids } : r < 0.85 ? { any: kids } : { not: kids[0]! }
}

const ALL_KEYS = ["s", "t", "v"]

describe("condition engine", () => {
  it("normalizes all/any/not correctly (truth table)", () => {
    const n: Normalizable = { all: [atom("v", "a", "b"), { not: { any: [atom("s", true), atom("v", "b")] } }] }
    const dnf = toDnf(n, domains, DEFAULT_LIMITS)
    for (const a of assignments(ALL_KEYS, domains, [], DEFAULT_LIMITS)) {
      expect(dnf.some((c) => matches(c, a))).toBe(a.get("v") === "a" && a.get("s") === false)
    }
  })

  it("agrees with direct evaluation on 500 seeded random conditions", () => {
    const next = rng(42)
    for (let i = 0; i < 500; i++) {
      const n = randomCondition(next, 3)
      let dnf: Clause[]
      try {
        dnf = toDnf(n, domains, DEFAULT_LIMITS)
      } catch (e) {
        expect(e).toBeInstanceOf(LimitExceeded)
        continue
      }
      for (const a of assignments(ALL_KEYS, domains, [], DEFAULT_LIMITS)) {
        expect(dnf.some((c) => matches(c, a)), JSON.stringify(n)).toBe(evaluate(n, a))
      }
    }
  })

  it("respects declared exclusions in overlap and enumeration", () => {
    const ex: Clause[] = [new Map([["s", new Set<Value>([true])], ["t", new Set<Value>([true])]])]
    const s: Clause = new Map([["s", new Set<Value>([true])]])
    const t: Clause = new Map([["t", new Set<Value>([true])]])
    expect(overlaps(s, t, [])).toBe(true)
    expect(overlaps(s, t, ex)).toBe(false)
    expect([...assignments(["s", "t"], domains, ex, DEFAULT_LIMITS)]).toHaveLength(3)
  })

  it("enumerates deterministically", () => {
    const run = () => [...assignments(ALL_KEYS, domains, [], DEFAULT_LIMITS)].map((a) => [...a].join())
    expect(run()).toEqual(run())
    expect(run()).toHaveLength(12)
  })

  it("throws instead of skipping when limits are exceeded", () => {
    const wide: Normalizable = { all: Array.from({ length: 5 }, () => ({ any: [atom("v", "a"), atom("s", true)] })) }
    expect(() => toDnf(wide, domains, { ...DEFAULT_LIMITS, maxClauses: 4 })).toThrow(LimitExceeded)
    expect(() => [...assignments(ALL_KEYS, domains, [], { ...DEFAULT_LIMITS, maxCombinations: 11 })]).toThrow(LimitExceeded)
    expect([...assignments(ALL_KEYS, domains, [], { ...DEFAULT_LIMITS, maxCombinations: 12 })]).toHaveLength(12)
  })
})

describe("version ranges", () => {
  it.each([
    ["0.1.0", "0.1.0", true], ["0.1.1", "0.1.0", false],
    ["0.1.5", "^0.1.0", true], ["0.2.0", "^0.1.0", false], ["0.0.9", "^0.1.0", false],
    ["1.4.0", "^1.2.0", true], ["2.0.0", "^1.2.0", false],
    ["1.2.9", "~1.2.3", true], ["1.3.0", "~1.2.3", false], ["1.2.2", "~1.2.3", false],
    ["1.0.0-beta", "1.0.0", false], ["1.2.4-rc.1", "^1.2.0", false], ["1.2.4-rc.1", "~1.2.0", false],
  ])("%s satisfies %s: %s", (v, r, ok) => expect(satisfies(v, r)).toBe(ok))
})
