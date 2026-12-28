import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { alertDialogFigmaReport } from "../src/components/alert-dialog.ts"
import { loadComponentInputs } from "../src/components/shared.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
type Obj = Record<string, any>

/** Alert Dialog's inputs with its header set's gap deviation replaced (or removed). */
function withHeaderDeviation(deviation: Obj | undefined) {
  const input = loadComponentInputs(root, "alert-dialog")
  const sets = input.sets.map((s) => {
    if (s.entry.set.name !== "AlertDialogHeader") return s
    const deviations = ((s.entry.deviations ?? []) as Obj[]).filter((d) => d.id !== "dev.alert-dialog-header-gap-sm")
    return { ...s, entry: { ...s.entry, deviations: deviation ? [...deviations, deviation] : deviations } }
  })
  return { ...input, sets }
}

const gapIssues = (input: ReturnType<typeof withHeaderDeviation>) => alertDialogFigmaReport(input as never).issues.filter((i) => i.part === "part.header" && i.property === "gap")
const base = { id: "dev.alert-dialog-header-gap-sm", ref: "part.header", kind: "simulation", property: "gap", description: "Test." }
const sm = { all: [{ part: "part.media", present: true }, { in: ["sm"], prop: "prop.size" }] }

describe("Figma value deviations", () => {
  it("without one, the small header's gap is a mismatch", () => {
    expect(gapIssues(withHeaderDeviation(undefined)).map((i) => [i.value, i.assignments])).toEqual([["mismatch", 8]])
  })

  it("a proposed deviation reports deviation-pending, an approved one deviation, naming it", () => {
    expect(gapIssues(withHeaderDeviation({ ...base, when: sm, status: "proposed" })).map((i) => [i.value, i.note, i.assignments])).toEqual([["deviation-pending", base.id, 8]])
    const approved = { ...base, when: sm, status: "approved", approval: { by: "github:test", at: "2026-12-17", evidence: { kind: "pull-request-review", url: "https://example.com/review" } } }
    expect(gapIssues(withHeaderDeviation(approved)).map((i) => [i.value, i.note, i.assignments])).toEqual([["deviation", base.id, 8]])
  })

  it("covers only the assignments its condition holds for, and only its property", () => {
    expect(gapIssues(withHeaderDeviation({ ...base, when: { in: ["default"], prop: "prop.size" }, status: "proposed" })).map((i) => i.value)).toEqual(["mismatch"])
    expect(gapIssues(withHeaderDeviation({ ...base, property: "padding-block-start", when: sm, status: "proposed" })).map((i) => i.value)).toEqual(["mismatch"])
  })
})
