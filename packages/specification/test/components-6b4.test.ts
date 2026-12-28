import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { aspectRatioCodeReport, aspectRatioFigmaReport, codeAspectRatio, loadAspectRatioCode, REPRESENTATIVE_RATIOS } from "../src/components/aspect-ratio.ts"
import { emptyCodeReport, emptyFigmaReport, emptyTree, loadEmptyCode } from "../src/components/empty.ts"
import { itemCodeReport, itemFigmaReport, itemGroupGap, itemTree, loadItemCode, ITEM_SOURCE } from "../src/components/item.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import type { CanonicalAssignment } from "../src/parity/enumeration.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const LTR = { dark: false, dir: "ltr" } as CodeState
const px = (m: Map<string, Obj | undefined>, k: string) => (m.get(k)?.value as Obj | undefined)?.px
const assignment = (props: Record<string, string>, parts: string[], all: string[]): CanonicalAssignment =>
  ({ props: new Map(Object.entries(props)), variables: new Map(all.map((p) => [`part:${p}`, parts.includes(p)])), contexts: new Map(), states: new Set() }) as unknown as CanonicalAssignment

describe("upstream", () => {
  it("adds verified lock entries for aspect-ratio, empty and item, reproduced at the pinned commit", () => {
    expect(lock.lockVersion).toBe("0.1.1")
    expect(lock.upstreams[0].commit).toBe("c666d3cf934de461faf5ebfb24717cf06ab3bbd5")
    for (const n of ["aspect-ratio", "empty", "item"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.reproduction.outputSha256 === f.registry.contentSha256, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", true, "identical", "untouched", 0])
      expect(f.reproduction.ranAt).toBeUndefined()
    }
  })

  it("Item composes the installed Separator and Base UI useRender, whose state becomes data attributes", () => {
    const source = readFileSync(join(repo, ITEM_SOURCE), "utf8")
    expect(source).toContain('import { Separator } from "@/components/ui/separator"')
    const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
    expect(readFileSync(join(base, "use-render/useRender.d.ts"), "utf8")).toContain("State properties are automatically converted to data-* attributes.")
  })
})

describe("element-tree evaluation", () => {
  it("Aspect Ratio: the inline --ratio reaches aspect-ratio for values outside the Figma presets", async () => {
    const code = await loadAspectRatioCode(repo)
    for (const r of REPRESENTATIVE_RATIOS) expect(codeAspectRatio(code, r.value)).toBe(r.value)
    expect(REPRESENTATIVE_RATIOS.filter((r) => !["16 / 9", "1 / 1", "9 / 16", "4 / 3"].includes(r.label)).length).toBeGreaterThan(0)
  })

  it("Empty: media variants and optional parts; the description's relaxed line height", async () => {
    const code = await loadEmptyCode(repo)
    const all = ["part.header", "part.media", "part.icon", "part.title", "part.description", "part.content"]
    const icon = code.elements(emptyTree(code, assignment({ "prop.media-variant": "icon" }, all, all)), LTR)
    expect([px(icon, "part.media|width"), px(icon, "part.icon|icon-size"), px(icon, "part.root|padding-block"), px(icon, "part.description|font-size")]).toEqual([32, 16, 24, 14])
    const bare = code.elements(emptyTree(code, assignment({ "prop.media-variant": "default" }, ["part.media", "part.title"], all)), LTR)
    expect([px(bare, "part.media|width"), bare.has("part.header|gap")]).toEqual([undefined, false])
  })

  it("Item: data-size reaches image media through group/item; xs drops the content gap", async () => {
    const code = await loadItemCode(repo)
    const all = ["part.media", "part.icon", "part.content", "part.title", "part.description", "part.actions", "part.header", "part.footer"]
    const at = (size: string) => code.elements(itemTree(code, assignment({ "prop.variant": "outline", "prop.size": size, "prop.media-variant": "image" }, all, all)), LTR)
    expect(["default", "sm", "xs"].map((s) => px(at(s), "part.media|width"))).toEqual([40, 32, 24])
    expect([px(at("default"), "part.content|gap"), px(at("xs"), "part.content|gap"), px(at("xs"), "part.description|font-size")]).toEqual([4, 0, 12])
    expect(["default", "sm", "xs"].map((s) => itemGroupGap(code, s))).toEqual([16, 10, 8])
  })

  it("memoized and uncached evaluations are identical over the full declared scope", async () => {
    for (const [name, load, report] of [
      ["aspect-ratio", loadAspectRatioCode, aspectRatioCodeReport],
      ["empty", loadEmptyCode, emptyCodeReport],
      ["item", loadItemCode, itemCodeReport],
    ] as const) {
      const input = loadComponentInputs(root, name)
      const code = await (load as (r: string) => Promise<any>)(repo)
      const m = (report as any)(input, code)
      expect(JSON.stringify(m)).toBe(JSON.stringify((report as any)(input, code, { memoize: false })))
    }
  }, 60_000)
})

describe("code parity", () => {
  it("aspect-ratio: no token comparisons; representative values all match", async () => {
    const r = aspectRatioCodeReport(loadComponentInputs(root, "aspect-ratio"), await loadAspectRatioCode(repo))
    expect(r.coverage.comparisons).toBe(0)
    expect((r.representative as Obj).values.map((v: Obj) => v.status)).toEqual(REPRESENTATIVE_RATIOS.map(() => "match"))
  })

  it("empty: every comparison matches over 512 assignments", async () => {
    const r = emptyCodeReport(loadComponentInputs(root, "empty"), await loadEmptyCode(repo))
    expect(r.coverage).toMatchObject({ partCombinations: 64, assignments: 512 })
    expect(Object.keys(r.value)).toEqual(["match-by-value"])
  })

  it("item: the unitless title and description line heights read their ratio tokens; deferred rendering is listed", async () => {
    const r = itemCodeReport(loadComponentInputs(root, "item"), await loadItemCode(repo))
    expect(r.coverage).toMatchObject({ partCombinations: 256, assignments: 27648 })
    expect(r.issues.filter((i) => i.value === "not-represented")).toEqual([])
    expect(r.issues.filter((i) => i.property === "line-height")).toEqual([])
    expect(r.deferred.map((d) => d.context)).toEqual(["render (interactive rendering)", "dropdown-menu-content"])
    expect(r.unsupportedSelectors.some((s) => s.includes("dropdown-menu-content"))).toBe(true)
  }, 60_000)
})

describe("Figma parity", () => {
  it("aspect-ratio: presets checked as geometry; 9 / 16 is drawn on whole pixels", () => {
    const r = aspectRatioFigmaReport(loadComponentInputs(root, "aspect-ratio"))
    expect(r.representative.values.map((v: Obj) => [v.ratio, v.status])).toEqual([["16 / 9", "match"], ["1 / 1", "match"], ["9 / 16", "pixel-rounded"], ["4 / 3", "match"]])
  })

  it("empty: six sets without anatomy problems; Figma matches the contract; content text is sample content", () => {
    const r = emptyFigmaReport(loadComponentInputs(root, "empty"))
    expect(r.anatomy.problems).toEqual([])
    expect(r.issues.filter((i) => i.value === "mismatch").map((i) => [i.part, i.property])).toEqual([])
    expect(r.coverage.notApplicable).toBeGreaterThan(0)
  })

  it("item: the muted fill and the title's and description's line heights (137.5 % and 150 %) match the contract; no anatomy problems", () => {
    const r = itemFigmaReport(loadComponentInputs(root, "item"))
    expect(r.anatomy.problems).toEqual([])
    expect([...new Set(r.issues.filter((i) => i.value === "mismatch").map((i) => `${i.part}|${i.property}`))].sort()).toEqual([])
    // leading-snug (1.375) and leading-normal (1.5) are drawn as Figma percentages, so no line height is left to report.
    expect(r.issues.filter((x) => x.property === "line-height")).toEqual([])
  })
})
