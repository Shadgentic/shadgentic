import { readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { assignShards } from "./support/shard-sequencer.ts"
import WEIGHTS from "./support/shard-weights.json" with { type: "json" }

const files = readdirSync(fileURLToPath(new URL(".", import.meta.url))).filter((f) => f.endsWith(".test.ts")).map((f) => `test/${f}`)
const loads = (a: Map<string, number>, count: number, w: Record<string, number> = WEIGHTS) => {
  const out = Array<number>(count).fill(0)
  for (const [p, s] of a) out[s - 1]! += w[p] ?? 0
  return out
}

describe("duration-weighted shards", () => {
  it("assigns every file to exactly one shard, whatever the discovery order", () => {
    for (const count of [1, 2, 3]) {
      const a = assignShards(files, count)
      expect([...a.keys()].sort()).toEqual([...files].sort())
      expect([...a.values()].every((s) => s >= 1 && s <= count)).toBe(true)
      expect(assignShards([...files].reverse(), count)).toEqual(a)
    }
  })

  it("places files missing from the table, at the table's median weight", () => {
    const a = assignShards(["test/a.test.ts", "test/b.test.ts", "test/c.test.ts", "test/new.test.ts"], 2, { "test/a.test.ts": 10, "test/b.test.ts": 6, "test/c.test.ts": 2 })
    // new.test.ts weighs 6 (the median): a → 1, b → 2, new → 2 (6 < 10), c → 1 (10 < 12).
    expect(Object.fromEntries(a)).toEqual({ "test/a.test.ts": 1, "test/b.test.ts": 2, "test/new.test.ts": 2, "test/c.test.ts": 1 })
  })

  it("balances the recorded suite within 1 % and separates its two heaviest files", () => {
    const a = assignShards(files, 2)
    const [one, two] = loads(a, 2)
    expect(Math.abs(one! - two!) / (one! + two!)).toBeLessThan(0.01)
    expect(a.get("test/components-6f5b-independence.test.ts")).not.toBe(a.get("test/evidence-cache.test.ts"))
  })

  it("lists only existing test files in the table", () => {
    expect(Object.keys(WEIGHTS).filter((p) => !files.includes(p))).toEqual([])
  })
})
