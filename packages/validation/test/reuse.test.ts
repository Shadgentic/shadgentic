import { describe, expect, it } from "vitest"
import type { InputDocument } from "../src/index.ts"
import { runValidation, validationStatistics } from "../src/index.ts"
import { FIXTURES, loadCase } from "./helpers.ts"

const valid = () => loadCase(`${FIXTURES}valid/complete`).inputs
const edit = (inputs: InputDocument[], index: number, change: (d: Record<string, any>) => void) =>
  inputs.map((d, i) => (i === index ? { ...d, content: JSON.stringify(((x) => (change(x), x))(JSON.parse(d.content))) } : d))
const executions = (f: () => void) => {
  const before = validationStatistics().executions
  f()
  return validationStatistics().executions - before
}

describe("validation reuse", () => {
  it("reuses the run for identical inputs and options, in any input order", () => {
    const inputs = valid()
    const first = runValidation(inputs)
    expect(executions(() => {
      expect(runValidation(inputs)).toBe(first)
      expect(runValidation([...inputs].reverse())).toBe(first)
      expect(runValidation(inputs.map((d) => ({ ...d })))).toBe(first)
    })).toBe(0)
  })

  it("never reuses a run when any document or validation option changes", () => {
    const inputs = valid()
    const first = runValidation(inputs)
    const status = edit(inputs, 0, (d) => (d.status = d.status === "published" ? "draft" : "published"))
    const license = edit(inputs, 0, (d) => (d.license = { spdx: "Apache-2.0" }))
    const data = edit(inputs, 0, (d) => (d.title = `${d.title} (changed)`))
    for (const changed of [status, license, data]) expect(runValidation(changed)).not.toBe(first)
    expect(runValidation(inputs, { approvedLicenses: ["MIT"] })).not.toBe(first)
    expect(runValidation(inputs, { limits: { maxClauses: 63 } })).not.toBe(first)
    // Authorization follows the current status, never a reused run.
    const doc = status[0]!.path
    expect(runValidation(status).report.documents.find((d) => d.path === doc)?.approval).not.toBe(first.report.documents.find((d) => d.path === doc)?.approval)
  })

  it("retains only the most recent runs", () => {
    const inputs = valid()
    runValidation(inputs)
    runValidation(edit(inputs, 0, (d) => (d.title = "a")))
    runValidation(edit(inputs, 0, (d) => (d.title = "b")))
    expect(executions(() => runValidation(inputs))).toBe(1)
  })
})

describe("validation results are immutable", () => {
  const run = runValidation(valid())

  it("rejects changes to documents, reports and diagnostics", () => {
    expect(() => ((run.ctx.documents[0]!.data as unknown as Record<string, unknown>).status = "published")).toThrow(TypeError)
    expect(() => (run.ctx.documents as unknown[]).push({})).toThrow(TypeError)
    expect(() => (run.report.summary as { errors: number }).errors++).toThrow(TypeError)
    expect(() => (run.report.diagnostics as unknown[]).push({})).toThrow(TypeError)
    const projection = [...run.projections.values()][0]!
    expect(() => ((projection.document as Record<string, unknown>).id = "sg.component.other")).toThrow(TypeError)
  })

  it("rejects changes to shared maps and sets", () => {
    expect(() => (run.projections as Map<string, never>).set("x", undefined as never)).toThrow(TypeError)
    expect(() => (run.projections as Map<string, never>).delete("x")).toThrow(TypeError)
    expect(() => (run.sensitive as Set<string>).add("x")).toThrow(TypeError)
    expect(() => run.ctx.tokens.clear()).toThrow(TypeError)
    expect(run.projections instanceof Map && run.sensitive instanceof Set).toBe(true)
  })
})
