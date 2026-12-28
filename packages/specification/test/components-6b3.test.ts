import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { alertCodeReport, alertFigmaReport, alertTree, loadAlertCode, ALERT_SOURCE } from "../src/components/alert.ts"
import { avatarCodeReport, avatarFigmaReport, avatarInGroup, avatarTree, loadAvatarCode } from "../src/components/avatar.ts"
import { cardCodeReport, cardFigmaReport, cardTree, loadCardCode } from "../src/components/card.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { figmaComparator } from "../src/parity/figma/compare.ts"
import type { CanonicalAssignment } from "../src/parity/enumeration.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const dims = (r: Obj) => Object.fromEntries((r.observationScope.dimensions as Obj[]).map((d) => [d.id, d.classification]))
const LTR: CodeState = { dark: false, dir: "ltr" } as CodeState
const px = (m: Map<string, Obj | undefined>, k: string) => (m.get(k)?.value as Obj | undefined)?.px
/** A hand-built assignment: props and present parts (everything else absent). */
const assignment = (props: Record<string, string>, parts: string[], all: string[]): CanonicalAssignment =>
  ({ props: new Map(Object.entries(props)), variables: new Map(all.map((p) => [`part:${p}`, parts.includes(p)])), contexts: new Map(), states: new Set() }) as unknown as CanonicalAssignment

describe("upstream", () => {
  it("uses the verified, untouched lock entries of alert, card and avatar", () => {
    for (const n of ["alert", "card", "avatar"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    }
  })

  it("Alert: role=alert is static markup; the variant changes colors only", () => {
    const source = readFileSync(join(repo, ALERT_SOURCE), "utf8")
    expect(source).toContain('role="alert"')
    expect(source).toContain("export { Alert, AlertTitle, AlertDescription, AlertAction }")
  })

  it("Avatar: Base UI 1.9.0 renders span, img and span; loading status and fallback delay are runtime props", () => {
    const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
    expect(JSON.parse(readFileSync(join(base, "package.json"), "utf8")).version).toBe("1.9.0")
    expect(readFileSync(join(base, "avatar/root/AvatarRoot.js"), "utf8")).toContain("useRenderElement)('span'")
    expect(readFileSync(join(base, "avatar/image/AvatarImage.js"), "utf8")).toContain("useRenderElement)('img'")
    expect(readFileSync(join(base, "avatar/image/AvatarImage.js"), "utf8")).toContain("onLoadingStatusChange")
    expect(readFileSync(join(base, "avatar/fallback/AvatarFallback.d.ts"), "utf8")).toContain("delay?: number")
  })
})

describe("element-tree evaluation", () => {
  it("Alert: :has, child-owner rules and inheritance follow the children that are present", async () => {
    const code = await loadAlertCode(repo)
    const all = ["part.icon", "part.title", "part.description", "part.action"]
    const without = code.elements(alertTree(code, assignment({ "prop.variant": "default" }, ["part.title"], all)), LTR)
    const withAll = code.elements(alertTree(code, assignment({ "prop.variant": "destructive" }, all, all)), LTR)
    // has-[>svg]:gap-x-2 and has-data-[slot=alert-action]:pr-18 only with those children.
    expect([px(without, "part.root|gap"), px(withAll, "part.root|gap")]).toEqual([2, 8])
    expect([px(without, "part.root|padding-inline-end"), px(withAll, "part.root|padding-inline-end")]).toEqual([10, 72])
    // *:[svg:not([class*='size-'])]:size-4 sizes the icon child.
    expect(px(withAll, "part.icon|icon-size")).toBe(16)
    // The title sets no color or size: it inherits them from the root.
    expect(without.get("part.title|foreground-color")?.value).toEqual(code.elements(alertTree(code, assignment({ "prop.variant": "default" }, [], all)), LTR).get("part.root|foreground-color")?.value)
    // *:data-[slot=alert-description]:text-destructive/90 (parent rule) beats text-muted-foreground.
    expect((withAll.get("part.description|foreground-color")?.value as Obj).color.alpha).toBeCloseTo(0.9)
  })

  it("Card: --card-spacing and data-size reach every part; partial compositions evaluate", async () => {
    const code = await loadCardCode(repo)
    const all = ["part.image", "part.header", "part.title", "part.description", "part.action", "part.content", "part.footer"]
    const sm = code.elements(cardTree(code, assignment({ "prop.size": "sm" }, ["part.header", "part.title", "part.content", "part.footer"], all)), LTR)
    expect([px(sm, "part.root|gap"), px(sm, "part.header|padding-inline-start"), px(sm, "part.content|padding-inline-end"), px(sm, "part.footer|padding-block-start")]).toEqual([12, 12, 12, 12])
    // group-data-[size=sm]/card:text-sm on the title; has-data-[slot=card-footer]:pb-0 on the card.
    expect([px(sm, "part.title|font-size"), px(sm, "part.root|padding-block-end")]).toEqual([14, 0])
    // A leading image removes the block-start padding; a title outside a header keeps its own style.
    const bare = code.elements(cardTree(code, assignment({ "prop.size": "default" }, ["part.image", "part.title"], all)), LTR)
    expect([px(bare, "part.root|padding-block-start"), px(bare, "part.root|padding-block-end"), px(bare, "part.title|font-size")]).toEqual([0, 16, 16])
    // An empty card: only the surface.
    const empty = code.elements(cardTree(code, assignment({ "prop.size": "default" }, [], all)), LTR)
    expect([...empty.keys()].every((k) => k.startsWith("part.root|"))).toBe(true)
  })

  it("Avatar: the ::after border, named-group badge sizes and a hidden sm badge icon", async () => {
    const code = await loadAvatarCode(repo)
    const all = ["part.image", "part.fallback", "part.badge", "part.badge-icon"]
    const at = (size: string) => code.elements(avatarTree(code, assignment({ "prop.size": size }, all, all)), LTR)
    const [sm, lg] = [at("sm"), at("lg")]
    expect([px(sm, "part.root|width"), px(lg, "part.root|width"), px(lg, "part.root|border-width")]).toEqual([24, 40, 1])
    expect([px(sm, "part.badge|width"), px(lg, "part.badge|width"), px(sm, "part.badge-icon|icon-size"), px(lg, "part.badge-icon|icon-size")]).toEqual([8, 12, undefined, 8])
    expect([px(sm, "part.fallback|font-size"), px(lg, "part.fallback|font-size")]).toEqual([12, 14])
  })

  it("Avatar group: a representative scenario, the child avatar's ring from the group's *: rule", async () => {
    const code = await loadAvatarCode(repo)
    const group = avatarInGroup(code, "default", LTR)
    expect([px(group, "part.root|ring-width"), px(group, "part.group-count|width")]).toEqual([2, 32])
    // The overlap (-space-x-2) is a margin on siblings, an unsupported selector, reported.
    expect(code.unsupportedSelectors).toEqual([":where(.-space-x-2 > :not(:last-child))"])
  })

  it("memoized and uncached tree evaluations are identical over the full declared scope", async () => {
    for (const [name, load, report] of [
      ["alert", loadAlertCode, alertCodeReport],
      ["card", loadCardCode, cardCodeReport],
      ["avatar", loadAvatarCode, avatarCodeReport],
    ] as const) {
      const input = loadComponentInputs(root, name)
      const code = await (load as (r: string) => Promise<any>)(repo)
      const m = (report as any)(input, code)
      expect(JSON.stringify(m)).toBe(JSON.stringify((report as any)(input, code, { memoize: false })))
      expect(m.coverage.comparisons).toBe(Object.values(m.value as Record<string, number>).reduce((a, b) => a + b, 0))
    }
  })
})

describe("code parity", () => {
  it("alert: the action padding is logical (pe-), so right-to-left documents match too", async () => {
    const r = alertCodeReport(loadComponentInputs(root, "alert"), await loadAlertCode(repo))
    expect(r.coverage).toMatchObject({ variantValues: 2, partCombinations: 16, assignments: 128 })
    expect(r.issues.filter((i) => i.value === "mismatch")).toEqual([])
    expect(r.deferred.map((d) => d.context)).toEqual(["role=alert live region"])
  })

  it("card: every optional-part combination; the title line height reads the snug ratio token", async () => {
    const r = cardCodeReport(loadComponentInputs(root, "card"), await loadCardCode(repo))
    expect(r.coverage).toMatchObject({ sizeValues: 2, partCombinations: 128, assignments: 1024 })
    expect(r.value["mismatch"]).toBeUndefined()
    expect(r.issues.filter((i) => i.value === "not-represented")).toEqual([])
    expect(r.issues.filter((i) => i.part === "part.title" && i.property === "line-height")).toEqual([])
  })

  it("avatar: its radii read the radius token (9999 px), so nothing is left unverified", async () => {
    const r = avatarCodeReport(loadComponentInputs(root, "avatar"), await loadAvatarCode(repo))
    expect(r.coverage).toMatchObject({ sizeValues: 3, partCombinations: 16, assignments: 192 })
    expect(r.issues.filter((i) => i.value === "unverified")).toEqual([])
    expect(r.deferred.map((d) => d.context)).toEqual(["image loading status"])
  })
})

describe("Figma parity", () => {
  it("alert: variant-decided icon and action presence; the RTL title layers are linked to the Title property, so no anatomy problem remains", () => {
    const r = alertFigmaReport(loadComponentInputs(root, "alert"))
    expect(dims(r)).toMatchObject({ "part.icon": "observed", "part.action": "observed", "part.description": "inferred" })
    expect(r.anatomy.problems).toEqual([])
  })

  it("a named line height: Figma's percent is compared with the ratio token, and no variable is expected", () => {
    const { compare } = figmaComparator(loadComponentInputs(root, "card") as never, {})
    const snug = { token: "sg.token.base.leading.snug" }
    expect(compare(snug, { variables: [], literal: 19.25, kind: "dimension", ratio: 1.375 }, "light", "line-height")).toEqual({ value: "match-by-value", contract: snug.token, figma: "137.5%" })
    expect(compare(snug, { variables: [], literal: 19.6, kind: "dimension", ratio: 1.4 }, "light", "line-height")).toMatchObject({ value: "mismatch", figma: "140%" })
    expect(compare(snug, { variables: ["Primitives/line-height/sm"], kind: "dimension" }, "light", "line-height")).toMatchObject({ value: "mismatch", details: { reason: "The contract binds a ratio of the font size; the layer's line height has no font size to resolve it." } })
  })

  it("card: six sets, each part compared only where a set draws it; Figma matches the contract", () => {
    const input = loadComponentInputs(root, "card")
    expect(input.sets.map((s) => s.entry.set.name)).toEqual(["Card", "CardHeader", "CardTitle", "CardDescription", "CardContent", "CardFooter"])
    const r = cardFigmaReport(input)
    expect(r.anatomy.problems).toEqual([])
    expect(r.issues.filter((i) => i.value === "mismatch").map((i) => [i.part, i.property, (i.details as Obj).figmaValue])).toEqual([])
  })

  it("avatar: overlay border, badge ring as stroke, image presence by variant; no anatomy problems", () => {
    const r = avatarFigmaReport(loadComponentInputs(root, "avatar"))
    expect(r.anatomy.problems).toEqual([])
    expect(dims(r)).toMatchObject({ "part.image": "observed", "part.badge": "inferred", "part.badge-icon": "observed" })
    expect(r.value).toEqual({ "match-by-value": r.coverage.comparisons })
  })

  it("never treats a part a set does not draw as observed in that set", () => {
    const r = cardFigmaReport(loadComponentInputs(root, "card"))
    const bySet = new Map((r.anatomy.resolution as Obj[]).map((a) => [a.set, a.parts]))
    expect(bySet.get("CardFooter")).toEqual(["part.footer"])
    // The Card set maps no layer: its root is the variant itself, and its slot content is opaque.
    expect(bySet.has("Card")).toBe(false)
  })
})
