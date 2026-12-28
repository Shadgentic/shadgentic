import { describe, expect, it } from "vitest"
import { DIAGNOSTIC_CODES, validateDocuments } from "../src/index.ts"
import { caseName, fixtureCases, loadCase } from "./helpers.ts"

const cases = fixtureCases()

describe("fixtures", () => {
  it("discovers valid and invalid cases", () => {
    expect(cases.some((c) => caseName(c).startsWith("valid/"))).toBe(true)
    expect(cases.some((c) => caseName(c).startsWith("invalid/"))).toBe(true)
  })

  for (const dir of cases) {
    it(`${caseName(dir)} produces exactly its expected codes`, () => {
      const { inputs, codes } = loadCase(dir)
      const report = validateDocuments(inputs)
      const actual = [...new Set(report.diagnostics.map((d) => d.code))].sort()
      expect(actual, JSON.stringify(report.diagnostics, null, 2)).toEqual(codes)
      if (caseName(dir).startsWith("valid/")) expect(report.summary.errors).toBe(0)
      else expect(report.summary.errors).toBeGreaterThan(0)
    })
  }

  it("exercises every diagnostic code at least once", () => {
    // Defense-in-depth codes that well-formed documents cannot trigger with the shipped
    // allowlists; publication.test.ts triggers them with deliberately broken allowlists.
    // SG-B017 (Figma anatomy) is exercised by bindings.test.ts, so the recorded fixture set stays frozen.
    const UNIT_TESTED = ["SG-V003", "SG-V005", "SG-B017"]
    const covered = new Set([...cases.flatMap((c) => loadCase(c).codes), ...UNIT_TESTED])
    const missing = Object.keys(DIAGNOSTIC_CODES).filter((code) => !covered.has(code))
    expect(missing).toEqual([])
  })
})
