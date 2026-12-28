import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { matcherFor } from "../src/code/cascade.ts"
import { kbdCodeReport, kbdFigmaReport, loadKbdCode, KBD_SOURCE } from "../src/components/kbd.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { loadSkeletonCode, skeletonCodeReport, skeletonFigmaReport } from "../src/components/skeleton.ts"
import { loadSpinnerCode, spinnerCodeReport, spinnerFigmaReport, SPINNER_SOURCE } from "../src/components/spinner.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const dims = (r: Obj) => Object.fromEntries((r.observationScope.dimensions as Obj[]).map((d) => [d.id, d.classification]))

describe("upstream", () => {
  it("uses the verified, untouched lock entries and records the installed icon library", () => {
    for (const n of ["kbd", "skeleton", "spinner"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    }
    const lucide = JSON.parse(readFileSync(createRequire(join(repo, "apps/website/package.json")).resolve("lucide-react/package.json"), "utf8"))
    expect(lucide.version).toBe("1.78.0")
  })

  it("Kbd and KbdGroup: one module, KbdGroup composes keys in nested kbd elements", () => {
    const source = readFileSync(join(repo, KBD_SOURCE), "utf8")
    expect(source).toContain("export { Kbd, KbdGroup }")
    expect(source).toMatch(/function KbdGroup\(\{ className, \.\.\.props \}: React\.ComponentProps<"div">\) \{\s*return \(\s*<kbd\s+data-slot="kbd-group"/)
  })

  it("Spinner: lucide Loader2Icon with role status and aria-label Loading, and no size prop", () => {
    const source = readFileSync(join(repo, SPINNER_SOURCE), "utf8")
    expect(source).toContain('<Loader2Icon data-slot="spinner" role="status" aria-label="Loading"')
    expect(source).toContain("React.ComponentProps<\"svg\">")
    expect(source).not.toMatch(/\bsize\s*[:=]/)
    expect(loadComponentInputs(root, "spinner").component.props).toBeUndefined()
  })
})

describe("shared engine capabilities", () => {
  it("reads ancestor slot markers: tooltip content and button group, nothing else", () => {
    const rule = (selector: string) => ({ order: 0, selector, atRules: [], declarations: [] }) as never
    const tip = matcherFor(rule(':where([data-slot="tooltip-content"]) .x'))
    expect("unsupported" in tip).toBe(false)
    if (!("unsupported" in tip)) {
      expect(tip.specificity).toEqual([0, 1, 0])
      expect(tip.test({ inTooltip: true } as never)).toBe(true)
      expect(tip.test({ inTooltip: false } as never)).toBe(false)
    }
    expect(matcherFor(rule(':where([data-slot="dialog-content"]) .x'))).toEqual({ unsupported: ':where([data-slot="dialog-content"]) .x' })
  })
})

describe("code parity", () => {
  it.each([
    ["kbd", loadKbdCode, kbdCodeReport],
    ["skeleton", loadSkeletonCode, skeletonCodeReport],
    ["spinner", loadSpinnerCode, spinnerCodeReport],
  ] as const)("%s: memoized and uncached reports are identical over the full declared scope", async (name, load, report) => {
    const input = loadComponentInputs(root, name)
    const code = await (load as (r: string) => Promise<any>)(repo)
    const m = (report as any)(input, code)
    expect(JSON.stringify(m)).toBe(JSON.stringify((report as any)(input, code, { memoize: false })))
    expect(m.unsupportedSelectors).toEqual([])
    expect(m.value.mismatch).toBeUndefined()
  })

  it("kbd: the tooltip context changes background and foreground only, through an ancestor marker", async () => {
    const r = kbdCodeReport(loadComponentInputs(root, "kbd"), await loadKbdCode(repo))
    expect(r.coverage).toMatchObject({ "tooltip-contentValues": 2, assignments: 8 })
    // The tooltip background reads its token in both modes (founder-approved, 2026-12-11): no longer a light-mode color-mix of --background.
    expect(r.issues.find((i) => i.property === "background-color" && i.contract === "sg.token.component.tooltip.kbd.bg")).toBeUndefined()
    expect(r.unrepresentedClasses).toEqual(["font-sans", "inline-flex", "items-center", "justify-center", "min-w-5", "select-none"])
  })

  it("skeleton and spinner: animation is compared as its keyframes name only", async () => {
    for (const [r, name] of [[skeletonCodeReport(loadComponentInputs(root, "skeleton"), await loadSkeletonCode(repo)), "pulse"], [spinnerCodeReport(loadComponentInputs(root, "spinner"), await loadSpinnerCode(repo)), "spin"]] as const) {
      expect(r.issues.some((i) => i.property === "animation-name" && i.value !== "match-by-value")).toBe(false)
      expect(r.coverage.comparisons).toBe(Object.values(r.value as Record<string, number>).reduce((a, b) => a + b, 0))
      expect(name).toMatch(/^(pulse|spin)$/)
    }
  })
})

describe("Figma parity", () => {
  it("kbd: tooltip context observed through the variant, line height not represented in Figma", () => {
    const r = kbdFigmaReport(loadComponentInputs(root, "kbd"))
    expect(r.observationScope.coverage.complete).toBe(true)
    expect(r.anatomy.problems).toEqual([])
    expect(dims(r)).toMatchObject({ "sg.config.axis.tooltip-content": "observed", "part.icon": "inferred", "part.label": "observed" })
    expect(r.issues.find((i) => i.property === "line-height")).toMatchObject({ value: "not-represented", side: "figma" })
  })

  it("skeleton: animation unsupported in Figma, dimensions not compared", () => {
    const r = skeletonFigmaReport(loadComponentInputs(root, "skeleton"))
    expect(r.value).toEqual({ "match-by-value": 8, unsupported: 4 })
    expect(r.issues.find((i) => i.property === "animation-name")).toMatchObject({ value: "unsupported" })
  })

  it("spinner: size options other than 16 are platform-only, unsupported observations, and coverage is not complete", () => {
    const r = spinnerFigmaReport(loadComponentInputs(root, "spinner"))
    expect(r.observationScope.unsupported.filter((u) => u.kind === "option").map((u) => (u as Obj).option)).toEqual(["12", "24", "32"])
    expect(r.observationScope.coverage).toMatchObject({ complete: false, observations: 4 })
    expect(r.observationScope.assumptions).toContain("Spinner size=16 is observed as the canonical rendering; 12|24|32 are platform-only.")
    expect(r.anatomy.resolution[0]!.results.map((x) => [x.part, x.status, x.variants])).toEqual([["part.root", "structural", 2]])
  })

  it("fails on a variant property that is neither mapped nor declared platform-only", () => {
    const input = loadComponentInputs(root, "spinner")
    // The report reads each set's binding entry (ComponentInputs.sets).
    const sets = input.sets.map((x) => ({ ...x, entry: { ...x.entry, platformOnly: undefined } }))
    expect(() => spinnerFigmaReport({ ...input, sets })).toThrow("variant property size is neither mapped nor declared platform-only")
  })
})
