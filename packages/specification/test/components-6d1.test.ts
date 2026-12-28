import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { accordionCodeReport, accordionFigmaReport, accordionScenarios, loadAccordionCode } from "../src/components/accordion.ts"
import { collapsibleCodeReport, collapsibleFigmaReport, loadCollapsibleCode } from "../src/components/collapsible.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { loadTabsCode, tabsCodeReport, tabsFigmaReport, tabsScenarios } from "../src/components/tabs.ts"
import { asInstalled } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const LTR = { dark: false, dir: "ltr" } as CodeState

describe("upstream", () => {
  it("verifies the three lock entries; Accordion was installed identically, then reads its tokens (approved, visual-only)", () => {
    const entry = (n: string) => (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
    for (const n of ["collapsible", "accordion", "tabs"]) {
      const f = entry(n)
      expect([f.reproduction.status, f.install.status, f.api.unresolved]).toEqual(["verified", "identical", 0])
    }
    for (const n of ["collapsible", "tabs"]) expect(asInstalled(entry(n))).toBe("untouched")
    expect(entry("accordion").modification).toMatchObject({ status: "visual-only", approval: { by: "github:matmac", evidence: { kind: "pull-request-review", url: expect.stringMatching(/^https:\/\/github\.com\/matmac\/shadgentic\/pull\/\d+$/) } } })
  })

  it("reads the Base UI 1.9.0 behavior the adapters rely on (DSC-006: 1.6.0 kept disabled disclosure triggers focusable)", () => {
    for (const f of ["collapsible/trigger/CollapsibleTrigger.js", "accordion/trigger/AccordionTrigger.js"]) expect(readFileSync(join(base, f), "utf8")).not.toContain("focusableWhenDisabled: true")
    expect(readFileSync(join(base, "tabs/tab/TabsTab.js"), "utf8")).toContain("focusableWhenDisabled")
  })
})

describe("cascade capabilities (composition)", () => {
  it("reads not-first: and not-last: as negated position", async () => {
    const code = await componentCode(repo, [["not-last:border-b", "not-first:border-t"]], undefined, { composition: true })
    expect(code.unsupportedSelectors).toEqual([])
    const tree: ElementSpec = { tag: "div", classes: [], children: [0, 1, 2].map((i) => ({ part: `part.c${i}`, tag: "div", classes: ["not-last:border-b", "not-first:border-t"] })) }
    const m = code.elements(tree, LTR)
    const w = (k: string) => (m.get(k)?.value as Obj | undefined)?.px
    expect([0, 1, 2].map((i) => [w(`part.c${i}|border-top-width`), w(`part.c${i}|border-bottom-width`)])).toEqual([[undefined, 1], [1, 1], [1, undefined]])
  })

  it("reads **: descendant rules from any ancestor's classes", async () => {
    const code = await componentCode(repo, [["**:data-[slot=icon]:size-4"]], undefined, { composition: true })
    expect(code.unsupportedSelectors).toEqual([])
    const icon = (slot: string): ElementSpec => ({ part: `part.${slot}`, tag: "svg", classes: [], attrs: { "data-slot": slot } })
    const m = code.elements({ tag: "button", classes: ["**:data-[slot=icon]:size-4"], children: [{ tag: "span", classes: [], children: [icon("icon"), icon("other")] }] }, LTR)
    expect([(m.get("part.icon|icon-size")?.value as Obj | undefined)?.px, m.get("part.other|icon-size")?.value]).toEqual([16, undefined])
  })
})

describe("code parity", () => {
  it("collapsible: no class, no binding, nothing compared", async () => {
    const r = collapsibleCodeReport(loadCodeInputs(root, "collapsible"), await loadCollapsibleCode(repo))
    expect([r.coverage.assignments, r.coverage.comparisons, r.value]).toEqual([64, 0, {}])
  })

  it("accordion: only the disabled trigger's opacity is not represented (Base UI 1.9.0 renders disabled, not aria-disabled)", async () => {
    const r = accordionCodeReport(loadComponentInputs(root, "accordion"), await loadAccordionCode(repo))
    expect(r.issues.filter((i) => i.value !== "match-by-value").map((i) => [i.part, i.property, i.value])).toEqual([["part.trigger", "opacity", "not-represented"]])
    // Consumer-content rules of the body (links and paragraphs inside a panel): no canonical part.
    expect(r.unsupportedSelectors).toEqual([".\\[\\&_a\\]\\:hover\\:text-foreground a:hover", ".\\[\\&_p\\:not\\(\\:last-child\\)\\]\\:mb-4 p:not(:last-child)"])
    const s = accordionScenarios(await loadAccordionCode(repo)).values as Obj[]
    expect(s.filter((x) => x.scenario === "item border by position" && x.items === 3).map((x) => x.borderBlockEnd)).toEqual([1, 1, null])
    expect(s.filter((x) => x.scenario === "disabled trigger").map((x) => x.opacityPercent)).toEqual([null, 50])
  })

  it("tabs: mismatches are right-to-left icon padding and the dark focused active border; the line radius is verified", async () => {
    const r = tabsCodeReport(loadComponentInputs(root, "tabs"), await loadTabsCode(repo))
    const mismatches = r.issues.filter((i) => i.value === "mismatch")
    for (const i of mismatches) {
      if (i.property === "border-color") for (const e of i.examples) expect(e).toMatch(/dark\/.*active.*focus-visible/)
      else {
        expect(i.property).toMatch(/^padding-inline-(start|end)$/)
        for (const e of i.examples) expect(e).toContain("/rtl/")
      }
    }
    // The line radius (rounded-none) reads the design system's none radius, so it is verified.
    expect(r.issues.filter((i) => i.value === "unverified").map((i) => [i.part, i.property])).toEqual([])
    expect((tabsScenarios(await loadTabsCode(repo)).values as Obj[]).find((x) => x.scenario === "orientation forwarded to Base UI")).toBeTruthy()
  })

  it("memoized and uncached evaluations are identical over every declared scope", async () => {
    for (const [load, report, inputs] of [
      [loadCollapsibleCode, collapsibleCodeReport, loadCodeInputs(root, "collapsible")],
      [loadAccordionCode, accordionCodeReport, loadComponentInputs(root, "accordion")],
      [loadTabsCode, tabsCodeReport, loadComponentInputs(root, "tabs")],
    ] as const) {
      const code = await (load as (r: string) => Promise<any>)(repo)
      const m = (report as any)(inputs, code)
      expect(JSON.stringify(m)).toBe(JSON.stringify((report as any)(inputs, code, { memoize: false })))
    }
  }, 120_000)
})

describe("Figma parity", () => {
  it("collapsible: every option is a platform-only example composition (nothing decoded or compared); each draws the trigger and the content, visible exactly when open", () => {
    const r = collapsibleFigmaReport(loadComponentInputs(root, "collapsible")) as Obj
    expect([r.coverage.observations, r.coverage.comparisons, r.observationScope.coverage.complete, r.anatomy.problems]).toEqual([0, 0, false, []])
    expect(r.representative.values).toHaveLength(16)
    expect(r.representative.values.every((v: Obj) => v.status === "consistent")).toBe(true)
    expect([...new Set(r.representative.values.map((v: Obj) => `${v.composition}:${v.trigger}:${v.content}`))]).toEqual(["demo:header/CollapsibleTrigger:CollapsibleContent", "button:CollapsibleTrigger:CollapsibleContent", "icon:CollapsibleTrigger:column/CollapsibleContent", "tree:CollapsibleTrigger:CollapsibleContent"])
  })

  it("accordion: AccordionItem is incomplete (open and disabled not drawn); no anatomy problem", () => {
    const r = accordionFigmaReport(loadComponentInputs(root, "accordion"))
    expect(r.observationScope.coverage.complete).toBe(false)
    expect(r.anatomy.problems).toEqual([])
  })

  it("tabs: complete snapshots; no anatomy problem; deterministic", () => {
    const a = tabsFigmaReport(loadComponentInputs(root, "tabs"))
    expect([a.observationScope.coverage.complete, a.anatomy.problems]).toEqual([true, []])
    expect(JSON.stringify(tabsFigmaReport(loadComponentInputs(root, "tabs")))).toBe(JSON.stringify(a))
  })
})
