import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { loadBadgeCode, badgeCodeReport, badgeFigmaReport, BADGE_SOURCE } from "../src/components/badge.ts"
import { labelCodeReport, labelFigmaReport, loadLabelCode } from "../src/components/label.ts"
import { loadSeparatorCode, separatorCodeReport, separatorFigmaReport } from "../src/components/separator.ts"
import { loadComponentInputs, staticClasses } from "../src/components/shared.ts"
import { selectorOf, SELECTOR_FLAGS } from "../src/code/translation.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const baseUi = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const by = (r: Obj, key: "dimensions") => Object.fromEntries((r.observationScope[key] as Obj[]).map((d) => [d.id, d.classification]))

describe("upstream", () => {
  it("uses the verified, untouched lock entries of the pinned commit", () => {
    const files = lock.upstreams[0].files as Obj[]
    for (const n of ["separator", "label", "badge"]) {
      const f = files.find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    }
    expect(lock.upstreams[0].commit).toBe("c666d3cf934de461faf5ebfb24717cf06ab3bbd5")
  })

  it("reads Base UI 1.9.0 Separator behavior the adapter relies on", () => {
    expect(JSON.parse(readFileSync(join(baseUi, "package.json"), "utf8")).version).toBe("1.9.0")
    expect(readFileSync(join(baseUi, "separator/SeparatorDataAttributes.d.ts"), "utf8")).toContain('orientation = "data-orientation"')
    const separator = readFileSync(join(baseUi, "separator/Separator.js"), "utf8")
    expect(separator).toContain("role: 'separator'")
    expect(separator).toContain("'aria-orientation': orientation")
    expect(separator).toContain("orientation = 'horizontal'")
  })

  it("reads class lists statically and fails on anything else", () => {
    expect(staticClasses('cn("a b", className)', "x")).toEqual(["a", "b"])
    expect(() => staticClasses('cn(cond ? "a" : "b", className)', "x")).toThrow(/exactly one/)
  })
})

describe("code parity", () => {
  it.each([
    ["separator", loadSeparatorCode, separatorCodeReport],
    ["label", loadLabelCode, labelCodeReport],
    ["badge", loadBadgeCode, badgeCodeReport],
  ] as const)("%s: memoized and uncached reports are identical over the full declared scope", async (name, load, report) => {
    const input = loadComponentInputs(root, name)
    const code = await (load as (r: string) => Promise<any>)(repo)
    const m = (report as any)(input, code)
    const u = (report as any)(input, code, { memoize: false })
    expect(JSON.stringify(m)).toBe(JSON.stringify(u))
    expect(m.unsupportedSelectors).toEqual([])
    expect(m.coverage.comparisons).toBe(Object.values(m.value as Record<string, number>).reduce((a, b) => a + b, 0))
  })

  it("separator: orientation thickness matches its token, the horizontal length is reported, not hidden", async () => {
    const r = separatorCodeReport(loadComponentInputs(root, "separator"), await loadSeparatorCode(repo))
    expect(r.coverage).toMatchObject({ orientationValues: 2, colorModes: 2, assignments: 8 })
    expect(r.issues.find((i) => i.property === "width" && i.value === "not-represented")).toMatchObject({ side: "contract", assignments: 4 })
    expect(r.unrepresentedClasses).toEqual(["data-vertical:self-stretch", "shrink-0"])
  })

  it("label: disabled appearance comes from group and peer relations, never from a prop", async () => {
    const input = loadComponentInputs(root, "label")
    expect(input.component.props.map((p: Obj) => p.id)).toEqual(["prop.children"])
    expect(SELECTOR_FLAGS[selectorOf({ data: { name: "data-disabled", value: "true" }, relation: "ancestor-group" })]).toBe("groupDisabled")
    expect(SELECTOR_FLAGS[selectorOf({ pseudo: "disabled", relation: "preceding-peer" })]).toBe("peerDisabled")
    const r = labelCodeReport(input, await loadLabelCode(repo))
    expect(r.coverage).toMatchObject({ stateCombinations: 4, assignments: 16 })
    expect(r.value["mismatch"]).toBeUndefined()
    // pointer-events none only inside a disabled group; opacity in both contexts.
    const pe = r.issues.filter((i) => i.property === "pointer-events")
    expect(pe).toEqual([])
    expect(r.unrepresentedClasses).toContain("peer-disabled:cursor-not-allowed")
  })

  it("badge: every upstream variant is enumerated without Button interaction assumptions", async () => {
    const input = loadComponentInputs(root, "badge")
    const code = await loadBadgeCode(repo)
    expect(code.variants).toEqual(input.component.props.find((p: Obj) => p.id === "prop.variant").values)
    const r = badgeCodeReport(input, code)
    expect(r.coverage).toMatchObject({ variantValues: 6, partCombinations: 4, stateCombinations: 8, assignments: 768 })
    expect(input.component.states.map((s: Obj) => s.id)).toEqual(["state.hover", "state.focus-visible", "state.invalid"])
    expect(r.deferred.map((d) => d.context)).toEqual(["render=a"])
    // Icon padding is logical (ps-1.5, pe-1.5), so right-to-left documents match too.
    expect(r.issues.filter((i) => i.value === "mismatch")).toEqual([])
  })

  it("badge: the source is the pinned upstream file", () => {
    expect(readFileSync(join(repo, BADGE_SOURCE), "utf8")).toContain("const badgeVariants = cva(")
  })
})

describe("Figma parity", () => {
  it("separator: complete snapshot, thickness raw in Figma, no anatomy", () => {
    const r = separatorFigmaReport(loadComponentInputs(root, "separator"))
    expect(r.observationScope.coverage).toMatchObject({ complete: true, observations: 8 })
    expect(r.anatomy.resolution).toEqual([])
    expect(r.dependency["unbound-raw"]).toBe(8)
    expect(by(r, "dimensions")).toMatchObject({ "prop.orientation": "observed", "sg.config.axis.color-mode": "inferred", "sg.config.axis.direction": "observed", "part.root": "fixed" })
  })

  it("label: one Figma disabled variant represents both external states; pointer events are unsupported", () => {
    const r = labelFigmaReport(loadComponentInputs(root, "label"))
    expect(r.anatomy.problems).toEqual([])
    expect(by(r, "dimensions")).toMatchObject({ "state.group-disabled": "observed", "state.peer-disabled": "observed", "part.icon": "inferred", "part.label": "observed", "prop.children": "fixed" })
    expect(r.value.unsupported).toBe(8)
    expect(r.issues.find((i) => i.property === "pointer-events")).toMatchObject({ value: "unsupported", assignments: 8 })
  })

  it("badge: icons resolve by identity; the label frame's text resolves by its declared path; the block padding matches; missing states are unrepresented, not assumed", () => {
    const r = badgeFigmaReport(loadComponentInputs(root, "badge"))
    expect(r.anatomy.problems).toEqual([])
    expect(r.anatomy.resolution[0]!.results.map((x) => [x.part, x.status, x.variants])).toEqual([
      ["part.icon-start", "resolved", 12],
      ["part.label", "structural", 12],
      ["part.icon-end", "resolved", 12],
    ])
    expect(by(r, "dimensions")).toMatchObject({ "state.hover": "unrepresented", "state.focus-visible": "unrepresented", "state.invalid": "unrepresented", "prop.variant": "observed" })
    expect(r.issues.filter((i) => i.property === "padding-block" && i.value === "mismatch")).toEqual([])
  })
})
