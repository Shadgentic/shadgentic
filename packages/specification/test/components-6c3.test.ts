import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { buttonGroupCodeReport, buttonGroupFigmaReport, buttonGroupScenarios, loadButtonGroupCode } from "../src/components/button-group.ts"
import { CHECKBOX_SOURCE } from "../src/components/checkbox.ts"
import { slotClasses } from "../src/components/choice-control.ts"
import { fieldCodeReport, fieldFigmaReport, fieldScenarios, loadFieldCode } from "../src/components/field.ts"
import { inputGroupCodeReport, inputGroupFigmaReport, loadInputGroupCode } from "../src/components/input-group.ts"
import { loadNativeSelectCode, nativeSelectCodeReport, nativeSelectFigmaReport } from "../src/components/native-select.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const LTR = { dark: false, dir: "ltr" } as CodeState
const px = (m: Map<string, Obj | undefined>, k: string) => (m.get(k)?.value as Obj | undefined)?.px

describe("upstream", () => {
  it("verifies the four lock entries; Button Group and Native Select are new and installed identically", () => {
    for (const n of ["field", "input-group", "button-group", "native-select"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    }
  })
})

describe("composition cascade", () => {
  const tree = (classes: string[][], attrs: Obj[] = [{}, {}, {}]): ElementSpec => ({ part: "part.root", tag: "div", classes: classes[0]!, attrs: { "data-slot": "group" }, children: [0, 1, 2].map((i) => ({ part: `part.c${i}`, tag: "button", classes: [], attrs: { "data-slot": "item", ...attrs[i] } })) })
  it("reads child targets with sibling relations (first, middle, last) and attribute presence", async () => {
    const lists = [["*:data-slot:rounded-r-none", "[&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-lg!", "[&>[data-slot]~[data-slot]]:border-l-0"]]
    const code = await componentCode(repo, lists, undefined, { composition: true })
    expect(code.unsupportedSelectors).toEqual([])
    const m = code.elements(tree(lists), LTR)
    const n = (k: string) => { const v = m.get(k)?.value as Obj | undefined; return v?.px ?? v?.n }
    expect(["c0", "c1", "c2"].map((c) => [n(`part.${c}|radius-top-right`), n(`part.${c}|border-left-width`)])).toEqual([[0, undefined], [0, 0], [10, 0]])
  })

  it("reads :has() over the tree: direct children, disabled descendants and the focused element", async () => {
    const lists = [["has-[>[data-slot=x]]:gap-2", "has-disabled:opacity-50", "has-[:focus-visible]:ring-3"]]
    const code = await componentCode(repo, lists, undefined, { composition: true })
    const spec = (child: Obj): ElementSpec => ({ part: "part.root", tag: "div", classes: lists[0]!, children: [child as ElementSpec] })
    expect(px(code.elements(spec({ tag: "span", classes: [], attrs: { "data-slot": "x" } }), LTR), "part.root|gap")).toBe(8)
    expect(code.elements(spec({ tag: "span", classes: [], attrs: { "data-slot": "x", disabled: "" } }), LTR).get("part.root|opacity")).toBeUndefined()
    expect(code.elements(spec({ tag: "input", classes: [], attrs: { disabled: "" } }), LTR).get("part.root|opacity")?.value).toEqual({ kind: "percent", p: 50 })
    expect(px(code.elements(spec({ tag: "input", classes: [], focused: true }), LTR), "part.root|ring-width")).toBe(3)
  })

  it("is opt-in: without it the standalone reading of every existing selector is unchanged", async () => {
    const lists = [slotClasses(repo, CHECKBOX_SOURCE, "checkbox")]
    const standalone = await componentCode(repo, lists)
    const composed = await componentCode(repo, lists, undefined, { composition: true })
    expect(standalone.unsupportedSelectors.filter((s) => s.includes("field"))).toHaveLength(5)
    expect(composed.unsupportedSelectors).toEqual([])
  })
})

describe("Field", () => {
  it("matches every enumerated comparison; memoized equals uncached", async () => {
    const input = loadComponentInputs(root, "field")
    const code = await loadFieldCode(repo)
    const r = fieldCodeReport(input, code)
    expect(Object.keys(r.value)).toEqual(["match-by-value"])
    expect(JSON.stringify(r)).toBe(JSON.stringify(fieldCodeReport(input, code, { memoize: false })))
  }, 120_000)

  it("records the controls' Field context (DSC-052): card ring suppression loses to the control's own focus ring; a disabled Field dims Checkbox", async () => {
    const s = fieldScenarios(await loadFieldCode(repo)).values as Obj[]
    const focused = s.filter((v) => v.scenario === "control in a choice card" && v.focused)
    expect(focused.every((v) => v.card.ringWidth === 3 && v.control.ringWidth === 3)).toBe(true)
    const disabled = Object.fromEntries(s.filter((v) => v.scenario === "disabled control in a disabled field").map((v) => [v.kind, [v.controlOpacity, v.standaloneOpacity]]))
    expect(disabled).toEqual({ checkbox: ['{"kind":"percent","p":50}', null], switch: ['{"kind":"percent","p":50}', '{"kind":"percent","p":50}'], radio: [null, null] })
  }, 120_000)

  it("Figma: the title binds the contract's weight (500); Figma matches the contract", () => {
    const f = fieldFigmaReport(loadComponentInputs(root, "field"))
    expect(f.issues.filter((i: Obj) => i.value === "mismatch").map((i: Obj) => [i.part, i.property])).toEqual([])
  })
})

describe("Input Group", () => {
  it("the only code mismatches and not-represented values are physical inline padding in right-to-left documents", async () => {
    const r = inputGroupCodeReport(loadComponentInputs(root, "input-group"), await loadInputGroupCode(repo))
    for (const i of r.issues.filter((x: Obj) => x.value !== "match-by-value")) {
      expect(i.property).toMatch(/^padding-inline-(start|end)$/)
      for (const e of i.examples) expect(e).toContain("/rtl/")
    }
  }, 120_000)

  it("Figma: compares the group box and the addon sets", () => {
    const f = inputGroupFigmaReport(loadComponentInputs(root, "input-group"))
    expect(f.observationScope.coverage.complete).toBe(true)
    expect(f.coverage.comparisons).toBeGreaterThan(0)
  })
})

describe("Button Group", () => {
  it("joins items by position, physically in both directions; Button's group radius applies", async () => {
    const code = await loadButtonGroupCode(repo)
    const s = buttonGroupScenarios(code).values as Obj[]
    const at = (o: string, dir: string, count: number, position: string) => s.find((v) => v.scenario === "joined items" && v.orientation === o && v.dir === dir && v.count === count && v.position === position)!
    expect([at("horizontal", "ltr", 3, "first").cornerRadii, at("horizontal", "ltr", 3, "middle").cornerRadii, at("horizontal", "ltr", 3, "last").cornerRadii]).toEqual([[10, 0, 0, 10], [0, 0, 0, 0], [0, 10, 10, 0]])
    expect(at("horizontal", "rtl", 3, "first").cornerRadii).toEqual(at("horizontal", "ltr", 3, "first").cornerRadii)
    expect(at("vertical", "ltr", 2, "last").borderWidths).toEqual([0, 1, 1, 1])
    expect(at("horizontal", "ltr", 1, "single").cornerRadii).toEqual([10, 10, 10, 10])
    expect(s.filter((v) => v.scenario === "button radius in a group" && v.inGroup !== v.standalone).map((v) => v.size)).toEqual(["xs", "sm", "icon-xs", "icon-sm"])
    expect(s.filter((v) => v.scenario === "group of groups").map((v) => v.gap)).toEqual([8, 8])
    const r = buttonGroupCodeReport(loadComponentInputs(root, "button-group"), code)
    // Text between items has every corner 0 (rounded-l-none and rounded-r-none), as Chromium draws it
    // (OI-014). rounded-none reads the design system's none radius, so the 0 is now measured against the
    // contract's 10px instead of left unverified. Before, the shorthand's 10px was read.
    expect(r.value).toEqual({ "match-by-value": 288, mismatch: 32 })
    expect(r.issues.filter((i: Obj) => i.value !== "match-by-value").map((i: Obj) => [i.part, i.property, i.value, i.assignments])).toEqual([["part.text", "radius", "mismatch", 32]])
    expect(buttonGroupFigmaReport(loadComponentInputs(root, "button-group")).coverage.comparisons).toBeGreaterThan(0)
  }, 120_000)
})

describe("Native Select", () => {
  it("the only code mismatches are physical inline padding in right-to-left documents; Figma's icon size matches the contract", async () => {
    const r = nativeSelectCodeReport(loadComponentInputs(root, "native-select"), await loadNativeSelectCode(repo))
    for (const i of r.issues.filter((x: Obj) => x.value === "mismatch")) for (const e of i.examples) expect(e).toContain("/rtl/")
    const f = nativeSelectFigmaReport(loadComponentInputs(root, "native-select"))
    expect(f.issues.filter((i: Obj) => i.part === "part.icon" && i.property === "icon-size" && i.value === "mismatch")).toEqual([])
    // pr-8 holds the absolutely positioned chevron; Figma lays it out in flow: 10 padding + 6 gap + 16 icon = 32 px.
    expect(f.issues.filter((i: Obj) => i.part === "part.select" && i.property === "padding-inline-end").map((i: Obj) => [i.value, i.dependency, i.figma, i.assignments])).toEqual([
      ["match-by-value", "different-structure", "Primitives/spacing/2-5 + Primitives/spacing/1-5 + Style/select/trigger/icon-size", 32],
    ])
  }, 120_000)
})
