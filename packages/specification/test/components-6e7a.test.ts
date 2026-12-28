import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { distributeLeadingIs } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { compileClasses } from "../src/code/tailwind.ts"
import {
  loadNavigationMenuCode,
  NAVIGATION_MENU_FIXED_PARTS,
  NAVIGATION_MENU_FIXED_PROPS,
  NAVIGATION_MENU_PROPERTIES,
  navigationMenuCodeReport,
  navigationMenuFigmaReport,
  navigationMenuShapeOf,
  navigationMenuTree,
} from "../src/components/navigation-menu.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { assignmentsOf, enumerationScope } from "../src/parity/enumeration.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ui = (n: string) => readFileSync(join(repo, `apps/website/src/components/ui/${n}.tsx`), "utf8")
const baseUi = (p: string) => readFileSync(join(repo, "apps/website/node_modules/@base-ui/react/navigation-menu", p), "utf8")
const distinct = (r: { issues: { part: string; property: string; value: string }[] }) => [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()
const stateOf = (a: Obj) => ({ dark: a.contexts.get("sg.config.axis.color-mode") === "sg.config.color-mode.dark", dir: a.contexts.get("sg.config.axis.direction") === "sg.config.direction.rtl" ? "rtl" : "ltr", hover: a.variables.get("state:state.hover") === true }) as CodeState
const LTR = { dark: false, dir: "ltr" } as CodeState
const value = (m: Map<string, { value?: unknown } | undefined>, k: string) => m.get(k)?.value

describe("upstream and primitives", () => {
  it("verifies the lock entry; Navigation Menu renders Base UI 1.9.0 NavigationMenu and needs no new dependency", () => {
    const f = (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === "apps/website/src/components/ui/navigation-menu.tsx")!
    expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved, f.registry.contentSha256]).toEqual(["verified", "identical", "untouched", 0, "c5a00b4a8247724a86f93ccc6e128954b6dfdc721b000ab3eecce36bfca15f84"])
    const imports = [...ui("navigation-menu").matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports).toEqual(["@base-ui/react/navigation-menu", "class-variance-authority", "cn", "lucide-react"])
  })

  it("NavigationMenuIndicator renders Base UI's NavigationMenu.Icon, the trigger's open-state icon, not a positional indicator (DSC-131)", () => {
    expect(ui("navigation-menu")).toMatch(/function NavigationMenuIndicator[\s\S]*?<NavigationMenuPrimitive\.Icon/)
    expect(baseUi("icon/NavigationMenuIcon.d.ts")).toContain("An icon that indicates that the trigger button opens a menu.")
    // Its only attribute is data-popup-open; Base UI's positional element is NavigationMenu.Arrow.
    expect(baseUi("icon/NavigationMenuIconDataAttributes.d.ts").match(/"data-[a-z-]+"/g)).toEqual(['"data-popup-open"'])
    expect(baseUi("index.parts.d.ts")).toContain("NavigationMenuArrow as Arrow")
  })

  it("Base UI 1.9.0 renders none of the Radix attributes the classes read (data-viewport, data-motion, data-state), and no data-open on the trigger (DSC-130)", () => {
    const parts = ["arrow", "backdrop", "content", "icon", "link", "popup", "positioner", "trigger"]
    const attributes = parts.flatMap((p) => baseUi(`${p}/NavigationMenu${p[0]!.toUpperCase()}${p.slice(1)}DataAttributes.d.ts`).match(/"data-[a-z-]+"/g) ?? [])
    for (const a of ['"data-viewport"', '"data-motion"', '"data-state"']) expect(attributes).not.toContain(a)
    expect(baseUi("trigger/NavigationMenuTriggerDataAttributes.d.ts").match(/"data-[a-z-]+"/g)).toEqual(['"data-popup-open"', '"data-pressed"', '"data-disabled"'])
    expect(ui("navigation-menu")).toContain("group-data-[viewport=false]/navigation-menu:bg-popover")
    expect(ui("navigation-menu")).toContain("data-[state=visible]:animate-in")
  })
})

describe("classes that generate no CSS (DSC-130)", () => {
  it("the content's activation-direction transitions, the popup's xs: width and easing-[ease] compile to nothing", async () => {
    const site = join(repo, "apps/website")
    const globals = readFileSync(join(site, "src/app/globals.css"), "utf8")
    const none = ["data-ending-style:data-activation-direction=left:translate-x-[50%]", "data-ending-style:data-activation-direction=right:translate-x-[-50%]", "data-starting-style:data-activation-direction=left:translate-x-[-50%]", "data-starting-style:data-activation-direction=right:translate-x-[50%]", "xs:w-(--popup-width)", "data-[ending-style]:easing-[ease]"]
    for (const c of none) {
      expect(ui("navigation-menu")).toContain(c)
      expect((await compileClasses(site, globals, [c])).rules).toEqual([])
    }
    // The positioner's before: rules compile but declare neither position nor height.
    const before = await compileClasses(site, globals, ["data-[side=bottom]:before:top-[-10px]", "data-[side=bottom]:before:left-0", "data-[side=bottom]:before:right-0"])
    expect(before.rules.flatMap((r) => r.declarations.map(([k]) => k)).sort()).toEqual(["content", "content", "content", "left", "right", "top"])
  })
})

describe("evaluator: stacked custom variants (Step 6e-7)", () => {
  it("distributes :is(.c:where(A), .c:where(B)) over its alternatives only when they are one class with zero-specificity :where()", () => {
    expect(distributeLeadingIs(':is(.x:where([data-state="active"]), .x:where([data-active]:not([data-active="false"]))):hover')).toEqual(['.x:where([data-state="active"]):hover', '.x:where([data-active]:not([data-active="false"])):hover'])
    expect(distributeLeadingIs(":is(.x, .y):hover")).toEqual([":is(.x, .y):hover"])
    expect(distributeLeadingIs(":is(.x:where([a]), .x[b]):hover")).toEqual([":is(.x:where([a]), .x[b]):hover"])
    expect(distributeLeadingIs(".x:hover")).toEqual([".x:hover"])
  })

  it("data-active:hover:bg-muted and data-active:focus:bg-muted apply on an active link, over data-active:bg-muted/50", async () => {
    const code = await componentCode(repo, [["data-active:bg-muted/50", "data-active:hover:bg-muted", "data-active:focus:bg-muted"]], undefined, { composition: true })
    const tree = (attrs: Record<string, string>, focused = false): ElementSpec => ({ tag: "body", classes: [], children: [{ part: "part.link", tag: "a", classes: ["data-active:bg-muted/50", "data-active:hover:bg-muted", "data-active:focus:bg-muted"], attrs, ...(focused ? { focused } : {}) }] })
    const alpha = (m: Map<string, { value?: unknown } | undefined>) => (value(m, "part.link|background-color") as Obj | undefined)?.color?.alpha
    expect([alpha(code.elements(tree({ "data-active": "" }), LTR)), alpha(code.elements(tree({ "data-active": "" }), { ...LTR, hover: true })), alpha(code.elements(tree({ "data-active": "" }, true), LTR)), alpha(code.elements(tree({}), { ...LTR, hover: true }))]).toEqual([0.5, 1, 1, 0])
    expect(code.unsupportedSelectors).toEqual([])
  })
})

/** Removes a part's element with its subtree. */
function without(tree: ElementSpec, part: string): ElementSpec {
  return { ...tree, children: (tree.children ?? []).filter((c) => c.part !== part).map((c) => without(c, part)) }
}
const partsOf = (t: ElementSpec): string[] => [...(t.part ? [t.part] : []), ...(t.children ?? []).flatMap(partsOf)]
const scope = () => enumerationScope(json("contracts/components/navigation-menu.json"), json("contracts/configurations/shadgentic.json"), json("bindings/code/website.json"), NAVIGATION_MENU_FIXED_PROPS, NAVIGATION_MENU_FIXED_PARTS)

describe("fixed props and parts: exhaustive independence", () => {
  it("center and end alignment and vertical orientation change no compared value, in every enumerated assignment", async () => {
    const code = await loadNavigationMenuCode(repo)
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/navigation-menu.json"), scope())) {
      const shape = navigationMenuShapeOf(a)
      const fixed = e.elements(navigationMenuTree(code, shape), stateOf(a))
      for (const variant of [{ align: "center" }, { align: "end" }, { orientation: "vertical" }]) {
        const m = e.elements(navigationMenuTree(code, { ...shape, ...variant }), stateOf(a))
        for (const [p, q] of NAVIGATION_MENU_PROPERTIES) if (JSON.stringify(m.get(`${p}|${q}`)) !== JSON.stringify(fixed.get(`${p}|${q}`))) throw new Error(`${JSON.stringify(variant)} changes ${p}|${q}`)
        checked++
      }
    }
    expect(checked).toBe(512 * 3)
  }, 120_000)

  it("removing any fixed part changes no compared value of another part, in every enumerated assignment", async () => {
    const code = await loadNavigationMenuCode(repo)
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/navigation-menu.json"), scope())) {
      const full = navigationMenuTree(code, navigationMenuShapeOf(a))
      const present = e.elements(full, stateOf(a))
      for (const f of NAVIGATION_MENU_FIXED_PARTS) {
        const reduced = without(full, f.id)
        const remaining = new Set(partsOf(reduced))
        const m = e.elements(reduced, stateOf(a))
        for (const [p, q] of NAVIGATION_MENU_PROPERTIES) if (remaining.has(p) && JSON.stringify(m.get(`${p}|${q}`)) !== JSON.stringify(present.get(`${p}|${q}`))) throw new Error(`removing ${f.id} changes ${p}|${q}`)
        checked++
      }
    }
    expect(checked).toBe(512 * NAVIGATION_MENU_FIXED_PARTS.length)
  }, 120_000)
})

describe("code parity", () => {
  it("every compared value matches; a disabled trigger is not dimmed (DSC-132) and focused links in the content keep no ring (DSC-133)", async () => {
    const code = await loadNavigationMenuCode(repo)
    const r = navigationMenuCodeReport(loadCodeInputs(root, "navigation-menu"), code)
    expect([(r.coverage as Obj).assignments, (r.coverage as Obj).partCombinations, (r.coverage as Obj).stateCombinations, distinct(r)]).toEqual([512, 2, 64, []])
    const base = { trigger: true, open: true, hover: false, triggerFocus: false, linkFocus: false, triggerDisabled: false, linkActive: false }
    expect(value(code.elements(navigationMenuTree(code, { ...base, open: false, triggerDisabled: true }), LTR), "part.trigger|opacity")).toBeUndefined()
    const focused = code.elements(navigationMenuTree(code, { ...base, linkFocus: true }), LTR)
    expect(value(focused, "part.link|ring-width")).toEqual({ kind: "length", px: 0 })
  })

  it("a link styled with navigationMenuTriggerStyle equals the closed trigger except for the link's gap and, when active, its background", async () => {
    const r = navigationMenuCodeReport(loadCodeInputs(root, "navigation-menu"), await loadNavigationMenuCode(repo))
    const values = (r.representative as Obj).values as Obj[]
    expect(values.length).toBe(8)
    for (const v of values) expect([v.status, Object.keys(v.differing)]).toEqual(["differs", v.scenario.endsWith("active link") ? ["gap", "background-color"] : ["gap"]])
  })

  it("memoized and uncached evaluations are identical", async () => {
    const code = await loadNavigationMenuCode(repo)
    const inputs = loadCodeInputs(root, "navigation-menu")
    expect(JSON.stringify(navigationMenuCodeReport(inputs, code))).toBe(JSON.stringify(navigationMenuCodeReport(inputs, code, { memoize: false })))
  })
})

describe("Figma parity", () => {
  it("the open trigger's fill matches the contract (DSC-134 resolved); the popup's text color is unobservable; deterministic", () => {
    const r = navigationMenuFigmaReport(loadComponentInputs(root, "navigation-menu"))
    expect(distinct(r)).toEqual(["part.popup foreground-color unsupported"])
    expect([(r.observationScope as Obj).coverage.incomplete, (r.anatomy as Obj).problems]).toEqual([["NavigationMenuContent: 3 variant(s) not decoded", "NavigationMenuLink: snapshot is not the complete variant product", "NavigationMenuLink: 4 variant(s) missing from the snapshot", "NavigationMenuLink: 14 variant(s) not decoded", "6 unsupported option(s)"], []])
    // Content layouts and Link styles are platform-only example compositions (dev.navigation-menu-example-compositions, approved in the PR #66 review).
    const f = json("bindings/figma/shadgentic-library.json").components.filter((c: Obj) => c.use.contract === "sg.component.navigation-menu")
    expect(f.map((c: Obj) => c.set.name)).toEqual(["NavigationMenu", "NavigationMenuList", "NavigationMenuItem", "NavigationMenuTrigger", "NavigationMenuIndicator", "NavigationMenuContent", "NavigationMenuLink"])
    expect(f.flatMap((c: Obj) => (c.deviations ?? []).map((d: Obj) => [d.id, d.status, d.approval.evidence.url]))).toEqual([["dev.navigation-menu-example-compositions", "approved", "https://github.com/matmac/shadgentic/pull/66#pullrequestreview-6150843591"], ["dev.navigation-menu-example-compositions", "approved", "https://github.com/matmac/shadgentic/pull/66#pullrequestreview-6150843591"]])
    expect(JSON.stringify(navigationMenuFigmaReport(loadComponentInputs(root, "navigation-menu")))).toBe(JSON.stringify(r))
  })

  it("records the incomplete NavigationMenuLink capture: list and icon links have no active variant", () => {
    const s = json("evidence/figma/components/navigationmenulink.snapshot.json")
    expect([s.completeness.cartesian, s.completeness.variants, s.completeness.expected]).toEqual([false, 14, 18])
  })
})
