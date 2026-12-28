import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { hoverCardCodeReport, hoverCardFigmaReport, hoverCardScenarios, hoverCardTree, loadHoverCardCode } from "../src/components/hover-card.ts"
import { loadPopoverCode, popoverCodeReport, popoverFigmaReport, popoverScenarios } from "../src/components/popover.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { loadTooltipCode, tooltipCodeReport, tooltipFigmaReport, tooltipScenarios, tooltipTree } from "../src/components/tooltip.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const LTR = { dark: false, dir: "ltr" } as CodeState

describe("upstream and Base UI", () => {
  it("verifies the three lock entries", () => {
    for (const n of ["tooltip", "popover", "hover-card"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved], n).toEqual(["verified", "identical", "untouched", 0])
    }
  })

  it("Base UI 1.9.0 popups declare open, closed, side and align attributes and no data-state (Tooltip's data-[state=delayed-open] rules are inert)", () => {
    for (const p of ["tooltip/popup/TooltipPopupDataAttributes.d.ts", "popover/popup/PopoverPopupDataAttributes.d.ts", "preview-card/popup/PreviewCardPopupDataAttributes.d.ts"]) {
      const d = readFileSync(join(base, p), "utf8")
      for (const a of ["data-open", "data-closed", "data-side", "data-align"]) expect(d, `${p} ${a}`).toContain(`"${a}"`)
      expect(d, p).not.toContain("data-state")
    }
    expect(readFileSync(join(repo, "apps/website/src/components/ui/tooltip.tsx"), "utf8")).toContain("data-[state=delayed-open]:animate-in")
  })
})

describe("composition", () => {
  it("keeps the portal boundary: the trigger and the positioner are siblings under the body", async () => {
    const code = await loadTooltipCode(repo)
    const t = tooltipTree(code, { open: true, side: "top", align: "center" }, true)
    expect([t.tag, t.children!.map((c) => c.part ?? c.attrs?.["data-base-ui-portal"] ?? c.tag)]).toEqual(["body", ["part.trigger", ""]])
    const h = hoverCardTree(await loadHoverCardCode(repo), { open: false, side: "bottom", align: "center" })
    expect(h.children![1]!.children![0]!.children![0]!.attrs).toMatchObject({ "data-closed": "", "data-side": "bottom" })
  })

  it("a Kbd in tooltip content takes Kbd's tooltip-context colors (Kbd's contract) and Tooltip's rounding", async () => {
    const code = await loadTooltipCode(repo)
    const m = code.elements(tooltipTree(code, { open: true, side: "top", align: "center" }, true), LTR)
    const bg = m.get("part.kbd|background-color")?.value as Obj
    expect(bg.kind).toBe("color")
    expect(bg.color.alpha).toBeCloseTo(0.2, 5)
    expect((m.get("part.kbd|radius-top-left")?.value as Obj | undefined)?.kind).toBe("length")
  })
})

describe("code parity", () => {
  it("tooltip: only the right-to-left end padding with a Kbd differs (pr-1.5 is physical)", async () => {
    const code = await loadTooltipCode(repo)
    const r = tooltipCodeReport(loadComponentInputs(root, "tooltip"), code)
    const issues = r.issues.filter((i) => i.value !== "match-by-value")
    expect(issues.map((i) => [i.part, i.property, i.value]).sort()).toEqual([["part.popup", "padding-inline-end", "mismatch"], ["part.popup", "padding-inline-start", "mismatch"]])
    for (const i of issues) for (const e of i.examples) expect(e).toMatch(/\/rtl\/kbd\//)
    const values = tooltipScenarios(code).values as Obj[]
    expect(values.filter((v) => v.scenario === "resolved side").every((v) => v.status === "same")).toBe(true)
    expect(values.filter((v) => v.scenario === "end padding with a Kbd").map((v) => [v.dir, v.kbd, v.inlineStart, v.inlineEnd])).toEqual([
      ["ltr", false, '{"kind":"length","px":12}', '{"kind":"length","px":12}'],
      ["ltr", true, '{"kind":"length","px":12}', '{"kind":"length","px":6}'],
      ["rtl", false, '{"kind":"length","px":12}', '{"kind":"length","px":12}'],
      ["rtl", true, '{"kind":"length","px":6}', '{"kind":"length","px":12}'],
    ])
  })

  it("popover and hover card: every comparison matches; no compared value depends on the resolved side", async () => {
    const popover = await loadPopoverCode(repo)
    const hover = await loadHoverCardCode(repo)
    for (const r of [popoverCodeReport(loadComponentInputs(root, "popover"), popover), hoverCardCodeReport(loadComponentInputs(root, "hover-card"), hover)]) expect(r.issues.filter((i) => i.value !== "match-by-value")).toEqual([])
    for (const s of [popoverScenarios(popover), hoverCardScenarios(hover)]) expect((s.values as Obj[]).every((v) => v.status === "same")).toBe(true)
  })

  it("memoized and uncached evaluations are identical", async () => {
    for (const [load, report, name] of [[loadTooltipCode, tooltipCodeReport, "tooltip"], [loadPopoverCode, popoverCodeReport, "popover"], [loadHoverCardCode, hoverCardCodeReport, "hover-card"]] as const) {
      const code = await (load as (r: string) => Promise<any>)(repo)
      const inputs = loadComponentInputs(root, name)
      expect(JSON.stringify((report as any)(inputs, code)), name).toBe(JSON.stringify((report as any)(inputs, code, { memoize: false })))
    }
  }, 60_000)
})

describe("Figma parity", () => {
  it("tooltip: complete; the kbd variant draws the reduced end padding, so every comparison matches; the label is observed without the Kbd", () => {
    const r = tooltipFigmaReport(loadComponentInputs(root, "tooltip"))
    expect([r.observationScope.coverage.complete, r.anatomy.problems]).toEqual([true, []])
    const issues = r.issues.filter((i) => i.value !== "match-by-value")
    expect(issues.map((i) => [i.part, i.property, i.value])).toEqual([])
  })

  it("popover: every comparison matches (the title is font-medium, 500, in both); PopoverContent's width options are platform-only", () => {
    const r = popoverFigmaReport(loadComponentInputs(root, "popover"))
    expect([r.anatomy.problems, r.observationScope.coverage.complete]).toEqual([[], false])
    expect(r.issues.filter((i) => i.value !== "match-by-value").map((i) => [i.part, i.property, i.value])).toEqual([])
  })

  it("hover card: every comparison matches; all three reports are deterministic", () => {
    const r = hoverCardFigmaReport(loadComponentInputs(root, "hover-card"))
    expect([r.observationScope.coverage.complete, r.anatomy.problems, r.issues.every((i) => i.value === "match-by-value")]).toEqual([true, [], true])
    for (const [f, n] of [[tooltipFigmaReport, "tooltip"], [popoverFigmaReport, "popover"], [hoverCardFigmaReport, "hover-card"]] as const) expect(JSON.stringify(f(loadComponentInputs(root, n)))).toBe(JSON.stringify(f(loadComponentInputs(root, n))))
  })
})
