import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { carouselCodeReport, carouselFigmaReport, carouselScenarios, loadCarouselCode } from "../src/components/carousel.ts"
import { loadResizableCode, resizableCodeReport, resizableFigmaReport, resizableScenarios } from "../src/components/resizable.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const website = createRequire(join(repo, "apps/website/package.json"))
const version = (pkg: string) => JSON.parse(readFileSync(join(dirname(website.resolve(`${pkg}/package.json`)), "package.json"), "utf8")).version

describe("upstream and dependencies", () => {
  it("verifies both lock entries", () => {
    for (const n of ["resizable", "carousel"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved], n).toEqual(["verified", "identical", "untouched", 0])
    }
  })

  it("installs exactly the versions the pinned upstream lockfile resolves", () => {
    const pkg = JSON.parse(readFileSync(join(repo, "apps/website/package.json"), "utf8"))
    expect([pkg.dependencies["react-resizable-panels"], pkg.dependencies["embla-carousel-react"]]).toEqual(["4.5.8", "8.5.2"])
    expect([version("react-resizable-panels"), version("embla-carousel-react")]).toEqual(["4.5.8", "8.5.2"])
  })
})

describe("code parity", () => {
  it("resizable: every comparison matches; the grip is assumed present and covered without it by scenarios", async () => {
    const code = await loadResizableCode(repo)
    const r = resizableCodeReport(loadComponentInputs(root, "resizable"), code)
    expect([r.coverage.assignments, r.issues.filter((i) => i.value !== "match-by-value")]).toEqual([96, []])
    const values = resizableScenarios(code).values as Obj[]
    const handle = values.filter((v) => v.scenario === "handle by orientation")
    expect(handle).toHaveLength(12)
    for (const v of handle) expect(v.orientation === "horizontal" ? v.width : v.height).toBe('{"kind":"length","px":1}')
    expect(values.find((v) => v.scenario === "group orientation class")).toMatchObject({ status: "inert", classes: ["aria-[orientation=vertical]:flex-col"], groupAttributes: ["data-group", "data-slot"] })
  })

  it("carousel: the right-to-left slide gutter (physical pl-4) is the only finding", async () => {
    const r = carouselCodeReport(loadComponentInputs(root, "carousel"), await loadCarouselCode(repo))
    const issues = r.issues.filter((i) => i.value !== "match-by-value")
    expect(issues.map((i) => [i.part, i.property, i.value])).toEqual([["part.item", "padding-inline-start", "not-represented"]])
    for (const e of issues[0]!.examples) expect(e).toContain("/rtl/")
  })

  it("carousel: every navigation button equals a standalone Button apart from Carousel's radius; gutter and scroll states", async () => {
    const values = carouselScenarios(await loadCarouselCode(repo)).values as Obj[]
    const equal = values.filter((v) => v.scenario === "navigation equals Button")
    expect([equal.length, equal.every((v) => v.status === "match")]).toEqual([192, true])
    const gutter = values.filter((v) => v.scenario === "slide gutter")
    expect(gutter.filter((v) => v.orientation === "horizontal").map((v) => [v.dir, v.inlineStart, v.inlineEnd])).toEqual([
      ...[1, 3, 5].map(() => ["ltr", '{"kind":"length","px":16}', "null"]),
      ...[1, 3, 5].map(() => ["rtl", "null", '{"kind":"length","px":16}']),
    ])
    const state = Object.fromEntries(values.filter((v) => v.scenario === "scroll state").map((v) => [v.position, [v.previousOpacity, v.nextOpacity]]))
    const half = '{"kind":"percent","p":50}'
    expect(state).toEqual({ start: [half, "null"], middle: ["null", "null"], end: ["null", half], "not scrollable": [half, half], loop: ["null", "null"] })
  })

  it("memoized and uncached evaluations are identical", async () => {
    for (const [load, report, name] of [[loadResizableCode, resizableCodeReport, "resizable"], [loadCarouselCode, carouselCodeReport, "carousel"]] as const) {
      const code = await (load as (r: string) => Promise<any>)(repo)
      const inputs = loadComponentInputs(root, name)
      expect(JSON.stringify((report as any)(inputs, code))).toBe(JSON.stringify((report as any)(inputs, code, { memoize: false })))
    }
  }, 120_000)
})

describe("Figma parity", () => {
  it("resizable: the defaultSize 25 option is platform-only; the vertical grip is unsupported (drawn rotated); deterministic", () => {
    const r = resizableFigmaReport(loadComponentInputs(root, "resizable"))
    expect([r.observationScope.coverage.complete, r.anatomy.problems]).toEqual([false, []])
    expect([...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()).toEqual(["part.grip height unsupported", "part.grip width unsupported"])
    expect(JSON.stringify(resizableFigmaReport(loadComponentInputs(root, "resizable")))).toBe(JSON.stringify(r))
  })

  it("carousel: CarouselItem draws the contract's gutter; basis options are platform-only; incomplete snapshots are reported; deterministic", () => {
    const r = carouselFigmaReport(loadComponentInputs(root, "carousel"))
    expect([r.observationScope.coverage.complete, r.anatomy.problems]).toEqual([false, []])
    expect([...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()).toEqual(["part.item padding-inline-start not-represented"])
    expect(JSON.stringify(carouselFigmaReport(loadComponentInputs(root, "carousel")))).toBe(JSON.stringify(r))
  })
})
