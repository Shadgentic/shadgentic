import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode } from "../src/code/component-code.ts"
import { loadProgressCode, progressCodeReport, progressFigmaReport } from "../src/components/progress.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { loadSliderCode, sliderCodeReport, sliderFigmaReport, sliderTree } from "../src/components/slider.ts"
import { loadToggleGroupCode, toggleGroupCodeReport, toggleGroupFigmaReport, toggleGroupScenarios } from "../src/components/toggle-group.ts"
import { loadToggleCode, toggleCodeReport, toggleElement, toggleFigmaReport } from "../src/components/toggle.ts"
import type { CanonicalAssignment } from "../src/parity/enumeration.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const LTR = { dark: false, dir: "ltr", horizontal: true, vertical: false } as CodeState
const val = (m: Map<string, Obj | undefined>, k: string) => m.get(k)?.value as Obj | undefined
const assignment = (props: Record<string, string>, vars: Record<string, unknown> = {}): CanonicalAssignment =>
  ({ props: new Map(Object.entries(props)), variables: new Map(Object.entries(vars)), contexts: new Map(), states: new Set() }) as unknown as CanonicalAssignment

describe("upstream", () => {
  it("verifies the four lock entries", () => {
    for (const n of ["slider", "progress", "toggle", "toggle-group"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    }
  })

  it("reads the Base UI 1.9.0 behavior the adapters rely on", () => {
    expect(readFileSync(join(base, "toggle/Toggle.js"), "utf8")).toContain("'aria-pressed': pressed")
    expect(readFileSync(join(base, "toggle-group/ToggleGroup.js"), "utf8")).toContain("multiple = false")
    expect(readFileSync(join(base, "progress/root/ProgressRoot.js"), "utf8")).toContain("`value === null` (or any non-finite value) keeps Progress indeterminate")
    expect(readFileSync(join(base, "slider/thumb/SliderThumb.js"), "utf8")).toContain("useRenderElement)('div'")
  })
})

describe("cascade capabilities", () => {
  it("reads a named group whose condition is a :where() flag fragment, and :first-child / :last-child", async () => {
    const code = await componentCode(repo, [["group/g", "data-horizontal:flex-col"], ["group-data-horizontal/g:first:rounded-l-lg"]])
    expect(code.unsupportedSelectors).toEqual([])
    const tree = (orientation: string) => ({ part: "part.root", tag: "div", classes: ["group/g"], attrs: { "data-orientation": orientation }, children: [0, 1].map((i) => ({ ...(i === 0 ? { part: "part.first" } : { part: "part.second" }), tag: "div", classes: ["group-data-horizontal/g:first:rounded-l-lg"] })) })
    const h = code.elements(tree("horizontal"), LTR)
    expect([val(h, "part.first|radius-top-left")?.px, val(h, "part.second|radius-top-left")]).toEqual([10, undefined])
    expect(code.elements(tree("vertical"), LTR).get("part.first|radius-top-left")).toBeUndefined()
  })
})

describe("element-tree evaluation", () => {
  it("Slider: orientation selects the track axis; the thumb ring appears on hover, focus or press", async () => {
    const code = await loadSliderCode(repo)
    const h = code.elements(sliderTree(code, assignment({ "prop.orientation": "horizontal" })), LTR)
    const v = code.elements(sliderTree(code, assignment({ "prop.orientation": "vertical" })), { ...LTR, horizontal: false, vertical: true })
    expect([val(h, "part.track|height")?.px, val(v, "part.track|width")?.px, val(v, "part.control|min-height")?.px]).toEqual([4, 4, 160])
    expect(h.get("part.thumb|ring-width")).toBeUndefined()
    for (const s of ["hover", "focusVisible", "pressed"]) expect(val(code.elements(sliderTree(code, assignment({ "prop.orientation": "horizontal" })), { ...LTR, [s]: true }), "part.thumb|ring-width")?.px).toBe(3)
  })

  it("Toggle: aria-pressed, not :active, gives the on fill", async () => {
    const code = await loadToggleCode(repo)
    const classes = code.classesFor("default", "default")
    const off = code.elements(toggleElement(classes, assignment({}, {})), LTR)
    const on = code.elements(toggleElement(classes, assignment({}, { "state:state.on": true })), LTR)
    const active = code.elements(toggleElement(classes, assignment({}, {})), { ...LTR, pressed: true })
    expect(val(on, "part.root|background-color")).not.toEqual(val(off, "part.root|background-color"))
    expect(val(active, "part.root|background-color")).toEqual(val(off, "part.root|background-color"))
  })

  it("Toggle Group: items equal a standalone Toggle; joined items round only the outer corners (physically)", async () => {
    const code = await loadToggleGroupCode(repo)
    const s = toggleGroupScenarios(code).values as Obj[]
    expect(s.filter((v) => v.scenario === "item equals Toggle").every((v) => v.status === "match")).toBe(true)
    const outline = s.filter((v) => v.scenario === "joined at spacing 0" && v.variant === "outline")
    expect(outline.map((v) => v.cornerRadii)).toEqual([[10, 0, 0, 10], [0, 0, 0, 0], [0, 10, 10, 0]])
    expect(outline.map((v) => v.borderWidths[3])).toEqual([1, 0, 0])
    expect(s.filter((v) => v.scenario === "gap by spacing").map((v) => v.gap)).toEqual([0, 4, 8])
  })

  it("memoized and uncached evaluations are identical over every declared scope", async () => {
    for (const [name, load, report] of [
      ["slider", loadSliderCode, sliderCodeReport],
      ["progress", loadProgressCode, progressCodeReport],
      ["toggle", loadToggleCode, toggleCodeReport],
      ["toggle-group", loadToggleGroupCode, toggleGroupCodeReport],
    ] as const) {
      const input = loadComponentInputs(root, name)
      const code = await (load as (r: string) => Promise<any>)(repo)
      const m = (report as any)(input, code)
      expect(JSON.stringify(m)).toBe(JSON.stringify((report as any)(input, code, { memoize: false })))
      expect(m.coverage.comparisons).toBe(Object.values(m.value as Record<string, number>).reduce((a, b) => a + b, 0))
    }
  }, 120_000)
})

describe("code parity", () => {
  it("slider: thumb disabled opacity is not represented (disabled: on a div); its radii read the radius tokens", async () => {
    const r = sliderCodeReport(loadComponentInputs(root, "slider"), await loadSliderCode(repo))
    expect(r.issues.filter((i) => i.value === "not-represented").map((i) => [i.part, i.property])).toEqual([["part.thumb", "opacity"]])
    expect(r.issues.filter((i) => i.value === "unverified")).toEqual([])
  })

  it("toggle: icon padding is logical (ps-, pe-), so nothing mismatches in either direction", async () => {
    const r = toggleCodeReport(loadComponentInputs(root, "toggle"), await loadToggleCode(repo))
    expect(r.issues.filter((i) => i.value === "mismatch")).toEqual([])
  })

  it("progress and toggle group: every enumerated comparison matches (progress's radius reads its token)", async () => {
    const p = progressCodeReport(loadComponentInputs(root, "progress"), await loadProgressCode(repo))
    expect(Object.keys(p.value).sort()).toEqual(["match-by-value"])
    const g = toggleGroupCodeReport(loadComponentInputs(root, "toggle-group"), await loadToggleGroupCode(repo))
    expect(Object.keys(g.value)).toEqual(["match-by-value"])
    expect(g.coverage).toMatchObject({ variantValues: 2, sizeValues: 3, orientationValues: 2, assignments: 48 })
  })
})

describe("Figma parity", () => {
  it("slider: the snapshot is not the full variant product (three vertical thumbs missing) and is incomplete evidence", () => {
    const r = sliderFigmaReport(loadComponentInputs(root, "slider"))
    expect(r.observationScope.coverage.complete).toBe(false)
  })

  it("progress: value presets are drawn as exact indicator widths; the 8 % variants link Show Label, so no anatomy problem remains", () => {
    const r = progressFigmaReport(loadComponentInputs(root, "progress"))
    expect(r.representative.values.every((v: Obj) => v.status === "match")).toBe(true)
    expect(r.anatomy.problems).toEqual([])
  })

  it("toggle and toggle group: no anatomy problems; the group's gap matches the contract", () => {
    const t = toggleFigmaReport(loadComponentInputs(root, "toggle"))
    expect(t.anatomy.problems).toEqual([])
    // label=false depicts an icon-only toggle (no data-icon, px-toggle-padding-x on both sides):
    // platform-only under dev.toggle-icon-only, so only the 60 labelled variants are compared.
    expect(t.observationScope.sets).toMatchObject([{ name: "Toggle", variants: 120, observedVariants: 60 }])
    expect(t.issues.filter((i) => i.value === "mismatch")).toEqual([])
    const g = toggleGroupFigmaReport(loadComponentInputs(root, "toggle-group"))
    expect(g.issues.filter((i) => i.value === "mismatch")).toEqual([])
  })
})
