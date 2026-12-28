import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import type { ElementSpec } from "../src/code/component-code.ts"
import { MENU_FIXED_PARTS } from "../src/components/menu.ts"
import { loadMenubarCode, MENUBAR_FIXED_PROPS, MENUBAR_PROPERTIES, menubarCodeReport, menubarFigmaReport, menubarShapeOf, menubarTree } from "../src/components/menubar.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { assignmentsOf, enumerationScope } from "../src/parity/enumeration.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ui = (n: string) => readFileSync(join(repo, `apps/website/src/components/ui/${n}.tsx`), "utf8")
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const distinct = (r: { issues: { part: string; property: string; value: string }[] }) => [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()
const stateOf = (a: Obj) => ({ dark: a.contexts.get("sg.config.axis.color-mode") === "sg.config.color-mode.dark", dir: a.contexts.get("sg.config.axis.direction") === "sg.config.direction.rtl" ? "rtl" : "ltr" }) as CodeState
const scope = () => enumerationScope(json("contracts/components/menubar.json"), json("contracts/configurations/shadgentic.json"), json("bindings/code/website.json"), MENUBAR_FIXED_PROPS, MENU_FIXED_PARTS)

describe("upstream, primitives and Base UI", () => {
  it("verifies the lock entry; Menubar renders the Dropdown Menu parts and Base UI Menu's selection items", () => {
    const f = (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === "apps/website/src/components/ui/menubar.tsx")!
    expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    expect(ui("menubar")).toContain('from "@/components/ui/dropdown-menu"')
    expect(ui("menubar")).toContain('from "@base-ui/react/menubar"')
    for (const own of ["<MenuPrimitive.CheckboxItem", "<MenuPrimitive.RadioItem"]) expect(ui("menubar")).toContain(own)
    for (const reused of ["<DropdownMenu ", "<DropdownMenuTrigger", "<DropdownMenuContent", "<DropdownMenuItem", "<DropdownMenuSubTrigger", "<DropdownMenuSubContent"]) expect(ui("menubar")).toContain(reused)
  })

  it("Base UI Menubar declares data-modal, data-orientation and data-has-submenu-open", () => {
    expect(readFileSync(join(base, "menubar/MenubarDataAttributes.d.ts"), "utf8").match(/"data-[a-z-]+"/g)).toEqual(['"data-modal"', '"data-orientation"', '"data-has-submenu-open"'])
  })
})

/** Removes a part's element; a group's children move up to its parent (a consumer may omit the group). */
function without(tree: ElementSpec, part: string): ElementSpec {
  const hoist = part === "part.group" || part === "part.radio-group"
  const children = (tree.children ?? []).flatMap((c) => (c.part === part ? (hoist ? (c.children ?? []).map((g) => without(g, part)) : []) : [without(c, part)]))
  return { ...tree, children }
}
const partsOf = (t: ElementSpec): string[] => [...(t.part ? [t.part] : []), ...(t.children ?? []).flatMap(partsOf)]

describe("fixed dimensions: exhaustive independence", () => {
  it("the bar's orientation changes no compared value, in every enumerated assignment", async () => {
    const code = await loadMenubarCode(repo)
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/menubar.json"), scope())) {
      const s = menubarShapeOf(a)
      const h = e.elements(menubarTree(code, { ...s, orientation: "horizontal" }), stateOf(a))
      const v = e.elements(menubarTree(code, { ...s, orientation: "vertical" }), stateOf(a))
      for (const [p, q] of MENUBAR_PROPERTIES) if (JSON.stringify(h.get(`${p}|${q}`)) !== JSON.stringify(v.get(`${p}|${q}`))) throw new Error(`orientation changes ${p}|${q}`)
      checked++
    }
    expect(checked).toBe(9216)
  }, 120_000)

  it("removing any fixed part changes no compared value of another part, in every enumerated assignment", async () => {
    const code = await loadMenubarCode(repo)
    const sc = scope()
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/menubar.json"), sc)) {
      const full = menubarTree(code, menubarShapeOf(a))
      const present = e.elements(full, stateOf(a))
      for (const f of sc.fixedParts!) {
        const reduced = without(full, f.id)
        const remaining = new Set(partsOf(reduced))
        const m = e.elements(reduced, stateOf(a))
        for (const [p, q] of MENUBAR_PROPERTIES) if (remaining.has(p) && JSON.stringify(m.get(`${p}|${q}`)) !== JSON.stringify(present.get(`${p}|${q}`))) throw new Error(`removing ${f.id} changes ${p}|${q}`)
        checked++
      }
    }
    expect(checked).toBe(9216 * MENU_FIXED_PARTS.length)
  }, 120_000)
})

describe("code parity", () => {
  it("the bar and trigger match; selection items' paddings are logical; the destructive highlight reads the alpha destructive tokens", async () => {
    const r = menubarCodeReport(loadCodeInputs(root, "menubar"), await loadMenubarCode(repo))
    expect([(r.coverage as Obj).assignments, r.fixedProps, r.unsupportedSelectors]).toEqual([9216, MENUBAR_FIXED_PROPS, ["@media (forced-colors: active) .outline-hidden"]])
    expect(distinct(r)).toEqual([])
    const values = (r.representative as Obj).values as Obj[]
    expect(values.find((v) => v.scenario === "second menu's closed trigger")!.status).toBe("same")
  })

  it("memoized and uncached evaluations are identical", async () => {
    const code = await loadMenubarCode(repo)
    const inputs = loadCodeInputs(root, "menubar")
    expect(JSON.stringify(menubarCodeReport(inputs, code))).toBe(JSON.stringify(menubarCodeReport(inputs, code, { memoize: false })))
  }, 120_000)
})

describe("Figma parity", () => {
  it("the label and the highlighted shortcut match the contract (DSC-119, DSC-117 resolved); the content sets bound with approved width deviations; deterministic", () => {
    const r = menubarFigmaReport(loadComponentInputs(root, "menubar"))
    expect(distinct(r)).toEqual(["part.checkbox-indicator foreground-color unsupported", "part.item background-color approximation", "part.item foreground-color approximation", "part.popup foreground-color unsupported", "part.radio-indicator foreground-color unsupported", "part.sub-popup foreground-color unsupported"])
    // The content sets' platform-only width options (DSC-120, approved deviations) stay undecoded.
    expect([(r.observationScope as Obj).coverage.incomplete, (r.anatomy as Obj).problems]).toEqual([["MenubarContent: 4 variant(s) not decoded", "MenubarSubContent: 3 variant(s) not decoded", "7 unsupported option(s)"], []])
    expect(JSON.stringify(menubarFigmaReport(loadComponentInputs(root, "menubar")))).toBe(JSON.stringify(r))
  })
})
