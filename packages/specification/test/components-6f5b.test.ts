import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { loadSidebarCode, SIDEBAR_BASE, SIDEBAR_SOURCES, sidebarCodeReport, sidebarFigmaReport, sidebarTree, type SidebarShape } from "../src/components/sidebar.ts"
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
const px = (m: Map<string, any>, k: string) => (m.get(k)?.value as { px?: number } | undefined)?.px

describe("upstream and implementation relationships", () => {
  it("locks sidebar.tsx (CLI transforms: imports and the panel icon) and use-mobile.ts (identical to the served item) as reproduced, installed and untouched", () => {
    const s = lock("apps/website/src/components/ui/sidebar.tsx")
    expect([s.reproduction.status, s.install.status, asInstalled(s), s.api.unresolved, s.reproduction.outputSha256 === s.registry.contentSha256, installedSha(s) === s.registry.contentSha256]).toEqual(["verified", "identical", "untouched", 0, true, false])
    const h = lock("apps/website/src/hooks/use-mobile.ts")
    expect([h.reproduction.status, h.install.status, installedSha(h) === h.registry.contentSha256]).toEqual(["verified", "identical", true])
    const imports = [...file("components/ui/sidebar.tsx").matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports).toEqual(["react", "@base-ui/react/merge-props", "@base-ui/react/use-render", "class-variance-authority", "cn", "@/hooks/use-mobile", "@/components/ui/button", "@/components/ui/input", "@/components/ui/separator", "@/components/ui/sheet", "@/components/ui/skeleton", "@/components/ui/tooltip", "lucide-react"])
  })

  it("keys the evidence on every component it renders and the hook that selects the mobile rendering", () => {
    expect(SIDEBAR_SOURCES.map((p) => p.split("/").pop())).toEqual(["button.tsx", "input.tsx", "separator.tsx", "skeleton.tsx", "sheet.tsx", "tooltip.tsx", "use-mobile.ts"])
  })

  it("writes the state cookie without SameSite or Secure and toggles on Cmd or Ctrl with B from anywhere (recorded requirements)", () => {
    const text = file("components/ui/sidebar.tsx")
    expect(text).toContain("document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`")
    expect(text).toContain('window.addEventListener("keydown", handleKeyDown)')
    const ids = (json("contracts/components/sidebar.json").accessibility as Obj[]).map((a) => a.id)
    expect(ids).toEqual(expect.arrayContaining(["a11y.keyboard-shortcut", "a11y.persistence", "a11y.mobile-sheet", "a11y.hydration", "a11y.navigation-semantics"]))
  })
})

describe("code parity", () => {
  it("compares every configuration, state and context exhaustively; every compared value matches", async () => {
    const r = sidebarCodeReport(loadCodeInputs(root, "sidebar"), await loadSidebarCode(repo)) as Obj
    expect([r.coverage.assignments, r.coverage.comparisons, r.coverage.stateCombinations, r.coverage.partCombinations]).toEqual([27_648, 2_133_504, 64, 2])
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({})
    expect((r.fixedParts as Obj[]).length).toBe(15)
    expect((r.fixedProps as Obj[]).map((p) => `${p.id}=${p.value}`)).toEqual(["prop.menu-button-variant=default", "prop.sub-button-size=md"])
    const rep = (r.representative as Obj).values as Obj[]
    expect(rep.filter((v) => v.status).map((v) => v.status)).toEqual(Array(rep.filter((v) => v.status).length).fill("same"))
    // The mobile sheet's own side width outranks the 18rem --sidebar-width (recorded).
    expect(rep.filter((v) => v.scenario === "mobile sheet").map((v) => [v.mobileWidthApplied, v.menu.status])).toEqual([[false, "same"], [false, "same"]])
    expect(rep.filter((v) => v.scenario.startsWith("show-on-hover")).map((v) => v.opacity.p)).toEqual([0, 100, 100])
  }, 300_000)

  it("reads the configuration through group and peer relations; leaves eight selectors unsupported", async () => {
    const code = await loadSidebarCode(repo)
    const m = (s: Partial<SidebarShape>, st: Partial<CodeState> = {}) => code.elements(sidebarTree(code, { ...SIDEBAR_BASE, ...s }), { dark: false, dir: "ltr", ...st } as CodeState)
    expect([px(m({}), "part.gap|width"), px(m({ collapsed: true }), "part.gap|width"), px(m({ collapsed: true, collapsible: "icon" }), "part.gap|width"), px(m({ collapsed: true, collapsible: "icon", variant: "floating" }), "part.gap|width")]).toEqual([256, 0, 48, 64])
    expect([px(m({ collapsed: true, collapsible: "icon", variant: "inset" }), "part.container|width"), px(m({ variant: "floating" }), "part.inner|radius"), px(m({ variant: "inset" }), "part.inset|radius")]).toEqual([66, 10, 14])
    expect([px(m({ collapsed: true, collapsible: "icon" }), "part.menu-button|width"), px(m({ action: true }), "part.menu-button|padding-inline-end"), px(m({ action: true }, { dir: "rtl" }), "part.menu-button|padding-inline-start")]).toEqual([32, 32, 32])
    expect(code.unsupportedSelectors).toHaveLength(8)
    // The active badge (peer-data-active/menu-button:) is read since DSC-156 option A.
    expect(code.unsupportedSelectors.filter((s) => /peer-data-active/.test(s))).toEqual([])
    expect(code.unsupportedSelectors.filter((s) => /forced-colors|webkit-scrollbar|:dir\(/.test(s))).toHaveLength(4)
  })

  it("applies an important padding shorthand over other rules' sides, as the browser does (DSC-172 resolved)", async () => {
    const code = await loadSidebarCode(repo)
    const m = code.elements(sidebarTree(code, { ...SIDEBAR_BASE, collapsible: "icon", collapsed: true, size: "lg" }), { dark: false, dir: "ltr" } as CodeState)
    // p-0! overrides p-2 and an action's pr-8 on every side.
    expect([px(m, "part.menu-button|padding-inline-start"), px(m, "part.menu-button|padding-inline-end"), px(m, "part.menu-button|padding-block-start")]).toEqual([0, 0, 0])
  })
})

describe("Figma", () => {
  const entries = () => (json("bindings/figma/shadgentic-library.json").components as Obj[]).filter((c) => c.use.contract === "sg.component.sidebar")

  it("binds all 23 components without a deviation; the Sidebar set holds collapsible at icon, the others the defaults", () => {
    expect(entries()).toHaveLength(23)
    expect(entries().filter((c) => c.platformOnly || c.deviations)).toEqual([])
    const fixed = (name: string) => (entries().find((c) => c.set.name === name)!.fixedProps as Obj[]).map((f) => `${f.prop}=${f.value}`)
    expect(fixed("Sidebar")).toEqual(["prop.collapsible=icon", "prop.menu-button-variant=default", "prop.menu-button-size=default", "prop.sub-button-size=md"])
    expect(fixed("SidebarMenuButton")).toEqual(["prop.side=left", "prop.variant=sidebar", "prop.collapsible=offcanvas", "prop.sub-button-size=md"])
  })

  it("reports a complete capture and decoding, no unverified comparison and no value difference (the action variant reserves the menu button's end, DSC-177 resolved; DSC-175 matches the agreed Figma value; DSC-176 resolved)", () => {
    const r = sidebarFigmaReport(loadComponentInputs(root, "sidebar")) as Obj
    expect((r.observationScope.sets as Obj[]).every((x) => x.completeness.cartesian && x.completeness.unresolvedVariables === 0)).toBe(true)
    expect([r.coverage.variants, r.observationScope.coverage.observations, r.observationScope.coverage.complete, r.observationScope.coverage.comparisons, r.observationScope.coverage.unverifiedComparisons]).toEqual([127, 354, true, 2200, 0])
    expect(r.anatomy.problems).toEqual([])
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({})
    const dims = (r.observationScope.dimensions as Obj[]).filter((d) => d.classification === "fixed" && d.kind === "prop").map((d) => d.id)
    // collapsible: held by every set (fixedProps); children: content samples of TEXT properties.
    expect(dims).toEqual(["prop.collapsible", "prop.children"])
  })
})
