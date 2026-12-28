import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { breadcrumbCodeReport, breadcrumbFigmaReport, loadBreadcrumbCode } from "../src/components/breadcrumb.ts"
import { loadPaginationCode, paginationCodeReport, paginationFigmaReport, paginationScenarios } from "../src/components/pagination.ts"
import { loadScrollAreaCode, scrollAreaCodeReport } from "../src/components/scroll-area.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { loadTableCode, tableCodeReport, tableFigmaReport, tableScenarios } from "../src/components/table.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const LTR = { dark: false, dir: "ltr" } as CodeState

describe("upstream", () => {
  it("verifies the four new lock entries, installed identically", () => {
    for (const n of ["breadcrumb", "pagination", "table", "scroll-area"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    }
  })

  it("Pagination renders the Button component (registry dependency button)", () => {
    expect(readFileSync(join(repo, "apps/website/src/components/ui/pagination.tsx"), "utf8")).toContain('import { Button } from "@/components/ui/button"')
  })
})

describe("cascade capabilities (composition)", () => {
  const value = (m: Map<string, Obj | undefined>, k: string) => (m.get(k)?.value as Obj | undefined)
  it("reads descendant combinators ([&_tr]:) from an ancestor, with positional compounds", async () => {
    const lists = [["[&_tr]:border-b", "[&_tr:last-child]:border-0"]]
    const code = await componentCode(repo, lists, undefined, { composition: true })
    expect(code.unsupportedSelectors).toEqual([])
    const tree: ElementSpec = { tag: "tbody", classes: lists[0]!, children: [0, 1].map((i) => ({ part: `part.r${i}`, tag: "tr", classes: [] })) }
    const m = code.elements(tree, LTR)
    expect([value(m, "part.r0|border-bottom-width")?.px, value(m, "part.r1|border-bottom-width")?.px]).toEqual([1, 0])
  })

  it("lets a more specific border-width shorthand override an earlier side longhand", async () => {
    const code = await componentCode(repo, [["border-b"], ["[&_tr:last-child]:border-0"]], undefined, { composition: true })
    const m = code.elements({ tag: "tbody", classes: ["[&_tr:last-child]:border-0"], children: [{ part: "part.row", tag: "tr", classes: ["border-b"] }] }, LTR)
    expect(value(m, "part.row|border-block-end-width")?.px).toBe(0)
  })
})

describe("code parity", () => {
  it("breadcrumb: every comparison matches", async () => {
    const r = breadcrumbCodeReport(loadComponentInputs(root, "breadcrumb"), await loadBreadcrumbCode(repo))
    expect(Object.keys(r.value)).toEqual(["match-by-value"])
  })

  it("pagination: links equal a standalone Button; the only mismatches are the physical edge paddings in right-to-left documents", async () => {
    const code = await loadPaginationCode(repo)
    const r = paginationCodeReport(loadComponentInputs(root, "pagination"), code)
    for (const i of r.issues.filter((i) => i.value === "mismatch")) {
      expect(i.property).toMatch(/^padding-inline-(start|end)$/)
      for (const e of i.examples) expect(e).toContain("/rtl/")
    }
    expect((paginationScenarios(code).values as Obj[]).filter((v) => v.scenario === "link equals Button").every((v) => v.status === "match")).toBe(true)
  })

  it("table: every comparison matches; only the last body row and the footer row have no bottom border", async () => {
    const code = await loadTableCode(repo)
    expect(Object.keys(tableCodeReport(loadComponentInputs(root, "table"), code).value)).toEqual(["match-by-value"])
    const rows = (tableScenarios(code).values as Obj[]).filter((v) => v.bodyRows === 3)
    expect(rows.map((v) => [v.section, v.index, v.borderBlockEnd])).toEqual([["header", 0, 1], ["body", 0, 1], ["body", 1, 1], ["body", 2, 0], ["footer", 0, 0]])
  })

  it("scroll area: the thumb's full radius is unverified (OI-013); everything else matches", async () => {
    const r = scrollAreaCodeReport(loadComponentInputs(root, "scroll-area"), await loadScrollAreaCode(repo))
    expect(r.issues.filter((i) => i.value !== "match-by-value").map((i) => [i.part, i.property, i.value])).toEqual([["part.thumb", "radius", "unverified"]])
  })

  it("memoized and uncached evaluations are identical over every declared scope", async () => {
    for (const [name, load, report] of [
      ["breadcrumb", loadBreadcrumbCode, breadcrumbCodeReport],
      ["pagination", loadPaginationCode, paginationCodeReport],
      ["table", loadTableCode, tableCodeReport],
      ["scroll-area", loadScrollAreaCode, scrollAreaCodeReport],
    ] as const) {
      const input = loadComponentInputs(root, name)
      const code = await (load as (r: string) => Promise<any>)(repo)
      expect(JSON.stringify((report as any)(input, code))).toBe(JSON.stringify((report as any)(input, code, { memoize: false })))
    }
  }, 120_000)
})

describe("Figma parity", () => {
  it("standalone components are captured as one-variant sets and bound", () => {
    const r = breadcrumbFigmaReport(loadComponentInputs(root, "breadcrumb")) as Obj
    expect(r.observationScope.sets.map((s: Obj) => [s.name, s.variants])).toEqual([["Breadcrumb", 1], ["BreadcrumbList", 1], ["BreadcrumbLink", 2], ["BreadcrumbPage", 1], ["BreadcrumbEllipsis", 1], ["BreadcrumbSeparator", 4]])
    expect(r.issues.filter((i: Obj) => i.value === "unsupported").map((i: Obj) => i.property).sort()).toEqual(["font-size", "line-height"])
  })

  it("platform-only options (separator dot, viewport desktop, align end) stay unsupported observations: captured complete, decoded in part", () => {
    for (const [name, sets] of [["breadcrumb", ["BreadcrumbSeparator"]], ["pagination", ["PaginationPrevious", "PaginationNext"]], ["table", ["TableHead", "TableCell"]]] as const) {
      const r = (name === "breadcrumb" ? breadcrumbFigmaReport : name === "table" ? tableFigmaReport : paginationFigmaReport)(loadComponentInputs(root, name)) as Obj
      for (const s of sets) expect(r.observationScope.sets.find((x: Obj) => x.name === s)).toMatchObject({ variants: 4, observedVariants: 2, completeness: { cartesian: true } })
      expect(r.observationScope.coverage.complete).toBe(false)
    }
  })

  it("table: row borders are read from the bottom stroke; deterministic", () => {
    const a = tableFigmaReport(loadComponentInputs(root, "table")) as Obj
    expect(a.issues.filter((i: Obj) => i.property === "border-block-end-width").map((i: Obj) => i.value)).toEqual(["match-by-value"])
    expect(JSON.stringify(tableFigmaReport(loadComponentInputs(root, "table")))).toBe(JSON.stringify(a))
  })
})
