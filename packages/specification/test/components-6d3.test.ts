import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode } from "../src/code/component-code.ts"
import { CALENDAR_FIXED_PROPS, calendarCodeReport, calendarFigmaReport, calendarTree, loadCalendarCode, type DayShape } from "../src/components/calendar.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { enumerationScope } from "../src/parity/enumeration.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const rdp = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("react-day-picker/package.json"))
const LTR = { dark: false, dir: "ltr" } as CodeState

describe("upstream and engine", () => {
  it("verifies the calendar lock entry", () => {
    const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === "apps/website/src/components/ui/calendar.tsx")!
    // An approved functional fix on top of the token reading: the day button receives its ref (OI-062).
    expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "functional-extension", 0])
  })

  it("reads the react-day-picker 10.0.2 behavior the contract relies on (upstream resolves 9.8.1)", () => {
    expect(JSON.parse(readFileSync(join(rdp, "package.json"), "utf8")).version).toBe("10.0.2")
    const source = readFileSync(join(rdp, "dist/esm/DayPicker.js"), "utf8")
    // range_middle excludes the range ends: the verified exclusions of the contract.
    expect(source).toContain("modifiers[SelectionState.range_middle] =\n                                                rangeIncludesDate(selectedValue, date, true, dateLib);")
    for (const a of ['"data-selected": modifiers.selected', '"data-disabled": modifiers.disabled', '"data-outside": day.outside', '"data-focused": modifiers.focused', '"data-today": modifiers.today']) expect(source).toContain(a)
  })
})

describe("cascade capabilities (composition)", () => {
  it("reads :nth-child(n) as a position among the parent's children", async () => {
    const cls = "[&:nth-child(2)]:border-t"
    const code = await componentCode(repo, [[cls]], undefined, { composition: true })
    expect(code.unsupportedSelectors).toEqual([])
    const m = code.elements({ tag: "tr", classes: [], children: [0, 1, 2].map((i) => ({ part: `part.c${i}`, tag: "td", classes: [cls] })) }, LTR)
    expect([0, 1, 2].map((i) => (m.get(`part.c${i}|border-top-width`)?.value as Obj | undefined)?.px)).toEqual([undefined, 1, undefined])
  })
})

describe("code parity", () => {
  it("fixes mode, caption layout and navigation variant in the enumeration and reports them", async () => {
    const inputs = loadCodeInputs(root, "calendar")
    const scope = enumerationScope(inputs.component, inputs.configuration, inputs.codeBinding, CALENDAR_FIXED_PROPS)
    expect([scope.props.map((p) => p.values.length), scope.stateCombinations.length, scope.assignments]).toEqual([[1, 1, 1], 320, 1280])
    expect(() => enumerationScope(inputs.component, inputs.configuration, inputs.codeBinding, [{ id: "prop.mode", value: "week", reason: "" }])).toThrow(/not a declared value/)
    const r = calendarCodeReport(inputs, await loadCalendarCode(repo)) as Obj
    expect(r.fixedProps).toEqual(CALENDAR_FIXED_PROPS)
  })

  it("no day part value depends on the fixed props (every state combination, both color modes)", async () => {
    const code = await loadCalendarCode(repo)
    const inputs = loadCodeInputs(root, "calendar")
    const scope = enumerationScope(inputs.component, inputs.configuration, inputs.codeBinding, CALENDAR_FIXED_PROPS)
    const key = (s: string) => s.slice(s.lastIndexOf(".") + 1).replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
    for (const states of scope.stateCombinations) {
      const day = Object.fromEntries(states.filter((s) => s !== "state.hover").map((s) => [key(s), true])) as DayShape
      for (const dark of [false, true]) {
        const state = { dark, dir: "ltr", hover: states.includes("state.hover") } as CodeState
        const values = (layout: string, variant: string) => {
          const m = code.elements(calendarTree(code, { captionLayout: layout, buttonVariant: variant, days: [day, {}], at: 0 }), state)
          return JSON.stringify([...m].filter(([k]) => k.startsWith("part.day")).sort())
        }
        const base = values("label", "ghost")
        for (const layout of ["dropdown", "dropdown-months"]) expect(values(layout, "outline"), `${states.join("+")} ${layout}`).toBe(base)
      }
    }
  }, 120_000)

  it("reports genuine findings only: dark hover on selected days and the unitless zero radius (the weekday size reads its token since #189)", async () => {
    const r = calendarCodeReport(loadCodeInputs(root, "calendar"), await loadCalendarCode(repo))
    const issues = r.issues.filter((i) => i.value !== "match-by-value")
    expect(issues.map((i) => [i.part, i.property, i.value])).toEqual([
      ["part.day", "radius", "unverified"],
      ["part.day-button", "background-color", "mismatch"],
      ["part.day-button", "background-color", "mismatch"],
      ["part.day-button", "foreground-color", "mismatch"],
      ["part.day-button", "radius", "unverified"],
    ])
    for (const i of issues.filter((x) => x.part === "part.day-button" && x.value === "mismatch")) for (const e of i.examples) expect(e).toMatch(/\/dark\/.*hover/)
    expect(r.unsupportedSelectors.every((s) => s.includes("rotate-180") || s.startsWith("@media"))).toBe(true)
  })

  it("scenarios: range corners, the selected day's corners by position and each fixed prop value", async () => {
    const values = (calendarCodeReport(loadCodeInputs(root, "calendar"), await loadCalendarCode(repo)).representative as Obj).values as Obj[]
    expect(values.filter((v) => v.scenario === "range of three days").map((v) => v.buttonRadii)).toEqual([[8, 8, 8, 8], [0, 0, 0, 0], [8, 8, 8, 8]])
    expect(values.filter((v) => v.scenario === "selected day corners by position").map((v) => [v.position, v.weekNumber, v.buttonRadii])).toEqual([
      ["first", false, [8, 10, 10, 8]], ["first", true, [8, 10, 10, 8]], ["middle", false, [10, 10, 10, 10]], ["middle", true, [10, 10, 10, 10]], ["last", false, [10, 8, 8, 10]], ["last", true, [10, 8, 8, 10]],
    ])
    expect(values.filter((v) => v.scenario === "navigation button variant")).toHaveLength(6)
    expect(values.filter((v) => v.scenario === "caption layout").map((v) => v.fontSize)).toEqual([14, 14, 14, 14])
  })

  it("memoized and uncached evaluations are identical", async () => {
    const code = await loadCalendarCode(repo)
    const inputs = loadCodeInputs(root, "calendar")
    expect(JSON.stringify(calendarCodeReport(inputs, code))).toBe(JSON.stringify(calendarCodeReport(inputs, code, { memoize: false })))
  }, 120_000)
})

describe("Figma parity", () => {
  it("both sets are complete; no anatomy problem; no platform-only option; deterministic", () => {
    const a = calendarFigmaReport(loadComponentInputs(root, "calendar"))
    expect([a.observationScope.coverage.complete, a.anatomy.problems, a.coverage.observations]).toEqual([true, [], 80])
    expect(JSON.stringify(calendarFigmaReport(loadComponentInputs(root, "calendar")))).toBe(JSON.stringify(a))
  })

  it("Figma matches the contract; the only finding is a day foreground color Figma does not represent", () => {
    const r = calendarFigmaReport(loadComponentInputs(root, "calendar"))
    const distinct = [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()
    expect(distinct).toEqual(["part.day foreground-color not-represented"])
  })
})
