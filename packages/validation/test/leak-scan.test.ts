import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { LEAK_SUBSTRING_MIN_LENGTH, type JsonValue } from "@shadgentic/contracts"
import { describe, expect, it } from "vitest"
import { createLeakMatcher, findLeaks, leakMatcherFor, runValidation } from "../src/index.ts"
import { findLeaksOracle } from "./leak-oracle.ts"

/** Deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Small alphabets force overlapping and nested matches; the Unicode units include a surrogate
// pair (one code point, two code units), lone surrogates and a combining mark.
const ALPHABETS = ["ab", "abc", "abcdefghijklmnopqrstuvwxyz0123456789:#-", "a😀𐀀\uD83Db́é"]
const same = (node: JsonValue, sensitive: ReadonlySet<string>) => expect(findLeaks(node, sensitive)).toEqual(findLeaksOracle(node, sensitive))

function randomCase(seed: number) {
  const r = rng(seed)
  const alphabet = ALPHABETS[Math.floor(r() * ALPHABETS.length)]!
  const units = [...alphabet]
  const str = (max: number) => Array.from({ length: Math.floor(r() * max) }, () => units[Math.floor(r() * units.length)]).join("")
  const patterns = Array.from({ length: Math.floor(r() * 12) }, () => str(14))
  // Duplicates, and strings straddling the threshold.
  if (patterns.length && r() < 0.5) patterns.push(patterns[0]!)
  const sensitive = new Set(patterns)
  const plant = (s: string) => {
    const p = patterns[Math.floor(r() * patterns.length)]
    if (!p || r() < 0.6) return s
    const at = Math.floor(r() * (s.length + 1))
    return r() < 0.3 ? p : s.slice(0, at) + p + s.slice(at)
  }
  const value = (depth: number): JsonValue => {
    const k = r()
    if (depth > 6 || k < 0.45) return plant(str(30))
    if (k < 0.55) return r() < 0.5 ? null : Math.floor(r() * 100)
    if (k < 0.75) return Array.from({ length: Math.floor(r() * 4) }, () => value(depth + 1))
    return Object.fromEntries(Array.from({ length: Math.floor(r() * 4) }, () => [plant(str(16)), value(depth + 1)]))
  }
  return { node: value(0), sensitive }
}

describe("leak scan equivalence with the naive oracle", () => {
  it("matches on 5,000 deterministic randomized cases (complete findings, in order)", () => {
    let leaking = 0
    for (let seed = 1; seed <= 5000; seed++) {
      const { node, sensitive } = randomCase(seed)
      const expected = findLeaksOracle(node, sensitive)
      expect(findLeaks(node, sensitive), `seed ${seed}`).toEqual(expected)
      if (expected.length) leaking++
    }
    // The generator must actually exercise leaks, not only clean inputs.
    expect(leaking).toBeGreaterThan(1000)
  })

  it("handles empty inputs and empty patterns", () => {
    same({}, new Set())
    same("", new Set([""]))
    same({ "": "" }, new Set([""]))
    same(["x", ""], new Set())
    expect(createLeakMatcher([]).contains("anything")).toBe(false)
  })

  it("keeps whole-string matching for short strings and the 8-unit substring threshold", () => {
    const sensitive = new Set(["abcdefg", "abcdefgh"])
    same(["abcdefg", "xabcdefgx", "abcdefgh", "xxabcdefghxx", "abcdefgX"], sensitive)
    expect(findLeaks(["xabcdefgx"], new Set(["abcdefg"]))).toEqual([])
    expect(findLeaks(["xabcdefghx"], new Set(["abcdefgh"]))).toEqual([{ pointer: "/0", match: "substring" }])
  })

  it("finds overlapping, nested and duplicate patterns", () => {
    const sensitive = new Set(["abcdefgh", "cdefghij", "defghijk", "aaaaaaaa", "aaaaaaaaab", "xyabcdefghxy"])
    same(["abcdefghij", "zzcdefghijzz", "aaaaaaaaaab", "aaaaaaa", "aaaaaaaaa", "abcdefgabcdefgh", "xyabcdefghx"], sensitive)
    same(["aaaaaaaab"], new Set(["aaaaaaab", "aaaaaaab"]))
  })

  it("follows JavaScript UTF-16 semantics, case-sensitively", () => {
    const emoji = "😀😀😀😀" // 8 code units
    const sensitive = new Set([emoji, "ABCDEFGH", "\uD800\uD800\uD800\uD800\uD800\uD800\uD800\uD800", "éééé"])
    same([`x${emoji}x`, "😀😀😀", "abcdefgh", "xABCDEFGHx", "\uD800".repeat(9), "éééé", "éééé!"], sensitive)
  })

  it("scans object keys and deeply nested values with exact pointers", () => {
    const sensitive = new Set(["secret-key-0001", "short"])
    let deep: JsonValue = { "a/b~c": "has secret-key-0001 inside", short: "short" }
    for (let i = 0; i < 300; i++) deep = i % 2 ? { [`k${i}`]: deep } : [deep]
    same(deep, sensitive)
    expect(findLeaks({ "x secret-key-0001 y": 1 }, sensitive)).toEqual([{ pointer: "/x secret-key-0001 y", match: "substring" }])
  })

  it("never reuses a matcher after the sensitive set changes", () => {
    const sensitive = new Set(["aaaaaaaa"])
    expect(leakMatcherFor(sensitive)).toBe(leakMatcherFor(sensitive))
    same(["xbbbbbbbbx"], sensitive)
    sensitive.add("bbbbbbbb")
    same(["xbbbbbbbbx"], sensitive)
    sensitive.delete("aaaaaaaa")
    sensitive.add("cccccccc")
    same(["xaaaaaaaax", "xccccccccx"], sensitive)
  })
})

describe("leak scan on the real specification", () => {
  const spec = fileURLToPath(new URL("../../specification", import.meta.url))
  const read = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? read(join(d, n)) : n.endsWith(".json") ? [join(d, n)] : []))
  const inputs = ["contracts", "bindings"].flatMap((d) => read(join(spec, d))).sort().map((p) => ({ path: relative(spec, p), content: readFileSync(p, "utf8") }))
  const run = runValidation(inputs)

  // The oracle is naive (every string against every private value), so on CI it alone took 13 to 30 s
  // over all ~100 projections (OI-059). It checks one projection of each kind here; its equivalence
  // with the scanner is covered by the 5,000 randomized cases above. The scanner itself checks every
  // projection: none leaks, and every seeded leak it should find is found.
  it("finds no leak in any projection and every seeded one, exactly as the oracle does for one projection of each kind", () => {
    expect(run.sensitive.size).toBeGreaterThan(1000)
    const sensitive = [...run.sensitive]
    const r = rng(7)
    const kinds = new Set<string>()
    for (const p of run.projections.values()) {
      const oracle = !kinds.has(p.kind)
      kinds.add(p.kind)
      expect(findLeaks(p.document as JsonValue, run.sensitive)).toEqual([])
      if (oracle) same(p.document as JsonValue, run.sensitive)
      // Seed private values into the public projection: as values, keys and substrings.
      const seeded = JSON.parse(JSON.stringify(p.document)) as Record<string, JsonValue>
      // Every exact seed is found; a substring seed only when long enough for substring matching.
      let detectable = 0
      for (let i = 0; i < 20; i++) {
        const s = sensitive[Math.floor(r() * sensitive.length)]!
        seeded[`seed-${i}`] = i % 3 === 0 ? s : i % 3 === 1 ? `prefix ${s} suffix` : { [s]: i }
        if (i % 3 !== 1 || s.length >= LEAK_SUBSTRING_MIN_LENGTH) detectable++
      }
      const found = findLeaks(seeded, run.sensitive)
      if (oracle) expect(found).toEqual(findLeaksOracle(seeded, run.sensitive))
      expect(found.length).toBeGreaterThanOrEqual(detectable)
    }
    expect([...kinds].sort()).toEqual(["binding.code", "binding.figma", "component", "configuration", "pattern", "token-set"])
  })
})
