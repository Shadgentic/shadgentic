import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { CHART_ASSUMED_PRESENT, CHART_BASE, CHART_PACKAGES, CHART_PROPERTIES, CHART_SOURCES, chartCodeReport, chartFigmaReport, chartTree, loadChartCode, type ChartShape } from "../src/components/chart.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const site = join(repo, "apps/website")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const file = (p: string) => readFileSync(join(site, "src", p), "utf8")
const lock = (path: string) => (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === path)!
const counts = (r: { issues: { part: string; property: string; value: string; assignments: number }[] }) =>
  Object.fromEntries([...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort().map((k) => [k, r.issues.filter((i) => `${i.part} ${i.property} ${i.value}` === k).reduce((n, i) => n + i.assignments, 0)]))
const value = (m: Map<string, any>, k: string) => m.get(k)?.value as { px?: number } | undefined

describe("upstream, package and implementation relationships", () => {
  it("locks chart.tsx as reproduced, installed identically (no CLI transform applies) and untouched, with one unresolved API default", () => {
    const l = lock("apps/website/src/components/ui/chart.tsx")
    expect([l.reproduction.status, l.install.status, asInstalled(l), l.api.unresolved, l.reproduction.outputSha256 === l.registry.contentSha256, installedSha(l) === l.registry.contentSha256]).toEqual(["verified", "identical", "untouched", 1, true, true])
    const imports = [...file("components/ui/chart.tsx").matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports).toEqual(["react", "cn", "recharts", "recharts"])
  })

  it("pins recharts and its react-is peer exactly at the reviewed versions", () => {
    const deps = JSON.parse(readFileSync(join(site, "package.json"), "utf8")).dependencies
    expect([deps.recharts, deps["react-is"]]).toEqual(["3.8.0", "19.3.0"])
    const installed = (n: string) => JSON.parse(readFileSync(join(site, `node_modules/${n}/package.json`), "utf8"))
    expect([installed("recharts").version, installed("recharts").license, installed("react-is").version, installed("react-is").license]).toEqual(["3.8.0", "MIT", "19.3.0", "MIT"])
    expect(readFileSync(join(repo, "pnpm-lock.yaml"), "utf8")).toContain("  recharts@3.8.0:\n    resolution: {integrity: sha512-Z/m38DX3L73ExO4Tpc9/iZWHmHnlzWG4njQbxsF5aSjwqmHNDDIm0rdEBArkwsBvR8U6EirlEHiQNYWCVh9sGQ==}")
    expect([CHART_PACKAGES, CHART_SOURCES]).toEqual([["recharts"], []])
  })

  it("writes the configuration into a style element unescaped (the trusted-input requirement) and composes no component", () => {
    const text = file("components/ui/chart.tsx")
    expect(text.match(/dangerouslySetInnerHTML/g)).toHaveLength(1)
    expect(text).toContain("return color ? `  --color-${key}: ${color};` : null")
    expect(text).not.toMatch(/@\/components\/ui\//)
    const contract = json("contracts/components/chart.json")
    expect((contract.accessibility as Obj[]).find((a) => a.id === "a11y.trusted-config")).toBeTruthy()
  })
})

describe("code parity", () => {
  it("compares every indicator and legend side in both modes and directions; every compared value matches", async () => {
    const r = chartCodeReport(loadCodeInputs(root, "chart"), await loadChartCode(repo)) as Obj
    expect([r.coverage.assignments, r.coverage.comparisons]).toEqual([36, 912])
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({})
    expect((r.representative as Obj).values.map((v: Obj) => v.status)).toEqual(Array(26).fill("same"))
  }, 120_000)

  it("leaves exactly the container's twelve rules on Recharts' SVG unsupported", async () => {
    const code = await loadChartCode(repo)
    expect(code.unsupportedSelectors).toHaveLength(12)
    expect(code.unsupportedSelectors.every((s) => s.includes(".recharts-"))).toBe(true)
  })

  it("reads the tooltip box, the indicators and the legend from the source's literals", async () => {
    const code = await loadChartCode(repo)
    const m = (s: Partial<ChartShape>) => code.elements(chartTree(code, { ...CHART_BASE, ...s }), { dark: false, dir: "ltr" } as CodeState)
    const base = m({})
    expect(["radius", "padding-inline-start", "padding-block", "gap", "font-size"].map((p) => value(base, `part.tooltip|${p}`)?.px)).toEqual([10, 10, 6, 6, 12])
    expect(["dot", "line", "dashed"].map((indicator) => value(m({ indicator }), "part.tooltip-indicator|width")?.px)).toEqual([10, 4, 0])
    expect([value(base, "part.legend|padding-block-start")?.px, value(m({ verticalAlign: "top" }), "part.legend|padding-block-end")?.px]).toEqual([12, 12])
    expect([value(base, "part.tooltip-icon|icon-size")?.px, value(base, "part.legend-icon|icon-size")?.px]).toEqual([10, 12])
    expect(CHART_ASSUMED_PRESENT).toHaveLength(11)
  })

  it("hiding the label, the indicator or the legend icon changes no other part's compared value (every indicator, side, mode and direction)", async () => {
    const code = await loadChartCode(repo)
    let checked = 0
    for (const indicator of ["dot", "line", "dashed"])
      for (const verticalAlign of ["top", "middle", "bottom"])
        for (const dark of [false, true])
          for (const dir of ["ltr", "rtl"]) {
            const s = { dark, dir } as CodeState
            const full = code.elements(chartTree(code, { ...CHART_BASE, indicator, verticalAlign }), s)
            for (const [change, part] of [[{ label: false }, "part.tooltip-label"], [{ tooltipIndicator: false }, "part.tooltip-indicator"], [{ hideIcon: true }, "part.legend-icon"]] as const) {
              const other = code.elements(chartTree(code, { ...CHART_BASE, indicator, verticalAlign, ...change }), s)
              expect(CHART_PROPERTIES.filter(([p]) => p !== part).filter(([p, q]) => JSON.stringify(full.get(`${p}|${q}`)) !== JSON.stringify(other.get(`${p}|${q}`))), `${part} ${indicator} ${verticalAlign}`).toEqual([])
              checked++
            }
          }
    expect(checked).toBe(36 * 3)
  }, 120_000)
})

describe("Figma", () => {
  const entries = () => (json("bindings/figma/shadgentic-library.json").components as Obj[]).filter((c) => c.use.contract === "sg.component.chart")

  it("binds all five sets; ChartContainer's type is platform-only under the approved deviation (DSC-164); ChartTooltipItem's dashed indicator width carries an approved deviation (DSC-167)", () => {
    expect(entries().map((c) => c.set.name)).toEqual(["ChartContainer", "ChartTooltipContent", "ChartTooltipItem", "ChartLegendContent", "ChartLegendItem"])
    const container = entries()[0]!
    expect((container.platformOnly as Obj[]).map((p) => `${p.property}=${p.option}`)).toEqual(["type=bar", "type=line", "type=area", "type=pie", "type=radar", "type=radial"])
    expect((container.deviations as Obj[]).map((d) => `${d.id} ${d.kind} ${d.status} ${d.approval.evidence.url}`)).toEqual(["dev.chart-type-illustrations simulation approved https://github.com/matmac/shadgentic/pull/84#pullrequestreview-6190572757"])
    expect(entries().slice(1).filter((c) => c.platformOnly || c.deviations).map((c) => [c.set.name, c.platformOnly, (c.deviations as Obj[]).map((d) => `${d.id} ${d.kind} ${d.status} ${d.ref} ${d.property} ${JSON.stringify(d.when)} ${d.approval?.evidence.url}`)])).toEqual([
      ["ChartTooltipItem", undefined, ['dev.chart-dashed-indicator-width approximation approved part.tooltip-indicator width {"in":["dashed"],"prop":"prop.indicator"} https://github.com/matmac/shadgentic/pull/234#pullrequestreview-6395751251']],
    ])
  })

  it("reports capture completeness, decoding and comparison coverage separately, and the dashed indicator's width under its approved deviation (DSC-167; DSC-165 and DSC-166 resolved)", () => {
    const r = chartFigmaReport(loadComponentInputs(root, "chart")) as Obj
    expect((r.observationScope.sets as Obj[]).every((x) => x.completeness.cartesian && x.completeness.unresolvedVariables === 0)).toBe(true)
    expect((r.observationScope.sets as Obj[]).reduce((n, x) => n + x.completeness.variants, 0)).toBe(24)
    // Capture is complete; ChartContainer's variants carry the platform-only type (approved deviation), so they decode to nothing canonical.
    expect([r.observationScope.coverage.observations, r.observationScope.coverage.complete, r.observationScope.coverage.incomplete, r.observationScope.coverage.comparisons, r.observationScope.coverage.unverifiedComparisons]).toEqual([64, false, ["ChartContainer: 6 variant(s) not decoded", "6 unsupported option(s)"], 396, 0])
    expect(r.anatomy.problems).toEqual([])
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({
      "part.legend padding-block-end not-represented": 4,
      "part.legend padding-block-start not-represented": 4,
      "part.tooltip-indicator width deviation": 4,
    })
    expect((r.issues as Obj[]).filter((i) => i.value === "deviation").map((i) => [i.part, i.property, i.note, i.assignments])).toEqual([["part.tooltip-indicator", "width", "dev.chart-dashed-indicator-width", 4]])
  })
})
