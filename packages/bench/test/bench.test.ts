import { readFileSync } from "node:fs"
import { join } from "node:path"
import { runValidation } from "@shadgentic/validation"
import { describe, expect, it } from "vitest"
import { lockedVersions } from "../src/environment.ts"
import { repo, scalingInputs, SCALING_KINDS } from "../src/scenarios.ts"
import { summarize } from "../src/stats.ts"

describe("statistics", () => {
  it("computes median and nearest-rank p95", () => {
    expect(summarize([5, 1, 3])).toEqual({ runs: 3, median: 3, p95: 5, min: 1, max: 5 })
    expect(summarize([4, 1, 3, 2])).toMatchObject({ median: 2.5, p95: 4 })
    expect(summarize(Array.from({ length: 20 }, (_, i) => i + 1))).toMatchObject({ median: 10.5, p95: 19 })
    expect(() => summarize([])).toThrow()
  })
})

describe("environment", () => {
  it("reads exact locked toolchain versions", () => {
    const v = lockedVersions(readFileSync(join(repo, "pnpm-lock.yaml"), "utf8"), ["typescript", "@base-ui/react", "not-a-package"])
    expect(v.typescript).toEqual(["5.9.3"])
    expect(v["@base-ui/react"]).toEqual(["1.9.0"])
    expect(v["not-a-package"]).toBeUndefined()
  })
})

describe("synthetic scaling inputs", () => {
  it.each(SCALING_KINDS)("%s produces valid specifications with distinct ids", async (kind) => {
    const inputs = await scalingInputs(kind, 2)
    expect(runValidation(inputs).report.summary.errors).toBe(0)
    expect(new Set(inputs.map((i) => i.path)).size).toBe(inputs.length)
  })
})
