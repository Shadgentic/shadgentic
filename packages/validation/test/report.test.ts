import { describe, expect, it } from "vitest"
import { canonicalize } from "@shadgentic/contracts"
import { validateDocuments } from "../src/index.ts"
import { FIXTURES, loadCase } from "./helpers.ts"

const complete = loadCase(`${FIXTURES}valid/complete`).inputs
const approvedInvalid = loadCase(`${FIXTURES}invalid/governance/approved-but-invalid`).inputs

describe("report", () => {
  it("is deterministic across runs and input order", () => {
    const a = canonicalize(validateDocuments(approvedInvalid) as never)
    const b = canonicalize(validateDocuments([...approvedInvalid].reverse()) as never)
    expect(b).toBe(a)
  })

  it("keeps schema, semantic, conformance and approval separate", () => {
    const report = validateDocuments(approvedInvalid)
    const tokens = report.documents.find((d) => d.path === "tokens.json")!
    expect(tokens).toMatchObject({ schema: "pass", semantic: "fail", approval: "approved" })
    expect(report.conformance).toBe("not-run")
  })

  it("never reports a passing draft as approved", () => {
    const report = validateDocuments(complete)
    for (const d of report.documents) {
      expect(d).toMatchObject({ schema: "pass", semantic: "pass", approval: "draft" })
    }
  })

  it("skips semantic validation for structurally invalid documents", () => {
    const report = validateDocuments([{ path: "x.json", content: "{}" }])
    expect(report.documents[0]).toMatchObject({ schema: "fail", semantic: "not-run" })
  })

  it("records input digests", () => {
    const report = validateDocuments([{ path: "x.json", content: "" }])
    expect(report.inputs[0]!.sha256).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
  })
})

describe("limits", () => {
  const library = loadCase(`${FIXTURES}valid/component-library`).inputs

  it("are configurable and report errors instead of skipping", () => {
    const report = validateDocuments(library, { limits: { maxCombinations: 2 } })
    expect(report.diagnostics.some((d) => d.code === "SG-P007")).toBe(true)
    expect(report.summary.errors).toBeGreaterThan(0)
  })

  it("default to 256 clauses and 4,096 combinations", async () => {
    const { DEFAULT_LIMITS } = await import("../src/conditions.ts")
    expect(DEFAULT_LIMITS).toEqual({ maxClauses: 256, maxCombinations: 4096 })
  })
})
