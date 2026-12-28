import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { contextMenuCodeReport, loadContextMenuCode } from "../src/components/context-menu.ts"
import { dropdownMenuCodeReport, loadDropdownMenuCode } from "../src/components/dropdown-menu.ts"
import { MENU_FIXED_PARTS, MENU_PROPERTIES, menuFigmaReport, menuShapeOf, menuTree, type MenuCode } from "../src/components/menu.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { assignmentsOf, enumerationScope } from "../src/parity/enumeration.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const ui = (n: string) => readFileSync(join(repo, `apps/website/src/components/ui/${n}.tsx`), "utf8")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const distinct = (r: { issues: { part: string; property: string; value: string }[] }) => [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()
const LTR = { dark: false, dir: "ltr" } as CodeState

describe("upstream, primitives and Base UI", () => {
  it("verifies both lock entries", () => {
    for (const n of ["dropdown-menu", "context-menu"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved], n).toEqual(["verified", "identical", "untouched", 0])
    }
  })

  it("Dropdown Menu wraps Base UI Menu and Context Menu Base UI ContextMenu; neither wrapper imports the other", () => {
    expect(ui("dropdown-menu")).toContain('from "@base-ui/react/menu"')
    expect(ui("context-menu")).toContain('from "@base-ui/react/context-menu"')
    expect(ui("dropdown-menu")).not.toContain("context-menu")
    expect(ui("context-menu")).not.toContain("dropdown-menu")
  })

  it("Base UI ContextMenu owns its Root, Trigger and Positioner and reuses Menu's Popup, items, indicators and submenu parts", () => {
    const parts = readFileSync(join(base, "context-menu/index.parts.d.ts"), "utf8")
    for (const own of ["ContextMenuRoot as Root", "ContextMenuTrigger as Trigger", "ContextMenuPositioner as Positioner"]) expect(parts).toContain(own)
    for (const reused of ["MenuPopup as Popup", "MenuItem as Item", "MenuCheckboxItem as CheckboxItem", "MenuRadioItem as RadioItem", "MenuSubmenuTrigger as SubmenuTrigger", "MenuGroupLabel as GroupLabel"]) expect(parts).toContain(reused)
    expect(readFileSync(join(base, "context-menu/root/ContextMenuRoot.d.ts"), "utf8")).toMatch(/Omit<Menu\.Root\.Props, 'handle' \| 'triggerId' \| 'defaultTriggerId' \| 'modal' \| 'openOnHover'/)
  })

  it("the submenu trigger maps its open state to data-popup-open only: Context Menu's data-open:bg-menu-item-bg-focus never matches (DSC-116)", () => {
    expect(readFileSync(join(base, "menu/submenu-trigger/MenuSubmenuTriggerDataAttributes.d.ts"), "utf8")).not.toContain('"data-open"')
    expect(readFileSync(join(base, "menu/submenu-trigger/MenuSubmenuTrigger.js"), "utf8")).toContain("triggerOpenStateMapping")
    const subTrigger = (n: string) => ui(n).slice(ui(n).indexOf("-sub-trigger"), ui(n).indexOf("[&_svg]", ui(n).indexOf("-sub-trigger")))
    expect(subTrigger("dropdown-menu")).toContain("data-popup-open:bg-menu-item-bg-focus")
    expect(subTrigger("context-menu")).not.toContain("data-popup-open")
  })

  it("the pinned code realizes only the Default Menu and Subtle Menu Accent configuration (DSC-114)", () => {
    const css = readFileSync(join(repo, "apps/website/src/app/globals.css"), "utf8")
    // The menus read their component tokens (--menu-* variables, canonical Default values only); no
    // inverted or translucent menu style is implemented.
    expect(css).not.toMatch(/translucent|inverted/)
    for (const n of ["dropdown-menu", "context-menu"]) expect(ui(n)).not.toMatch(/cn-menu-target|cn-menu-translucent/)
    const menu = json("contracts/tokens/menu.json")
    expect(menu.tokens.find((t: Obj) => t.id === "sg.token.menu.bg").values.map((v: Obj) => v.select["sg.config.axis.menu"])).toEqual(["sg.config.menu.default", "sg.config.menu.inverted", "sg.config.menu.default-translucent", "sg.config.menu.inverted-translucent"])
  })
})

describe("evaluator capabilities (composition only)", () => {
  const tree = (classes: string[], focused: boolean, attrs: Record<string, string> = {}, child: ElementSpec = { part: "part.c", tag: "span", classes: [] }): ElementSpec => ({ tag: "div", classes: ["text-muted-foreground"], children: [{ part: "part.x", tag: "div", classes, attrs, ...(focused ? { focused: true } : {}), children: [child] }] })
  const value = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

  it("reads :focus on the focused element of a composed tree, and leaves it unsupported standalone", async () => {
    const cls = ["focus:bg-accent"]
    const code = await componentCode(repo, [cls], undefined, { composition: true })
    expect(code.unsupportedSelectors).toEqual([])
    expect(value(code.elements(tree(cls, true), LTR), "part.x|background-color")).not.toBe(value(code.elements(tree(cls, false), LTR), "part.x|background-color"))
    expect((await componentCode(repo, [cls])).unsupportedSelectors).toEqual([".focus\\:bg-accent:focus"])
  })

  it("reads conditions on the owner of descendant, named-group and child rules", async () => {
    const owner = ["focus:**:text-accent-foreground", "group/x", "data-[variant=destructive]:*:[svg]:text-destructive"]
    const shortcut = ["group-focus/x:text-accent-foreground"]
    const code = await componentCode(repo, [owner, shortcut], undefined, { composition: true })
    expect(code.unsupportedSelectors).toEqual([])
    const of = (focused: boolean, attrs: Record<string, string> = {}, child?: ElementSpec) => code.elements(tree(owner, focused, attrs, child), LTR)
    expect(value(of(true), "part.c|foreground-color")).not.toBe(value(of(false), "part.c|foreground-color"))
    const named = (focused: boolean) => value(of(focused, {}, { part: "part.c", tag: "span", classes: shortcut }), "part.c|foreground-color")
    expect(named(true)).not.toBe(named(false))
    const svg = (variant: string) => value(of(false, { "data-variant": variant }, { part: "part.c", tag: "svg", classes: [] }), "part.c|foreground-color")
    expect(svg("destructive")).not.toBe(svg("default"))
  })
})

describe("enumeration: fixed parts (ADR S6-81)", () => {
  const conf = json("contracts/configurations/shadgentic.json")
  const binding = json("bindings/code/website.json")
  const contract = json("contracts/components/dropdown-menu.json")

  it("holds mapped optional parts present, reports them, and rejects any other part", () => {
    const all = enumerationScope(contract, conf, binding)
    const fixed = MENU_FIXED_PARTS.concat(["part.checkbox-indicator", "part.radio-indicator"].map((id) => ({ id, reason: "r" })))
    const scope = enumerationScope(contract, conf, binding, [], fixed)
    expect([all.parts.length, all.assignments, scope.parts, scope.partCombinations.length, scope.assignments]).toEqual([12, 18874368, [], 1, 4608])
    expect(scope.fixedParts).toEqual(fixed)
    expect([...assignmentsOf(contract, scope)].every((a) => fixed.every((f) => a.variables.get(`part:${f.id}`) === true))).toBe(true)
    expect(() => enumerationScope(contract, conf, binding, [], [{ id: "part.item-icon", reason: "unmapped" }])).toThrow(/not a mapped optional part/)
    expect(() => enumerationScope(contract, conf, binding, [], [{ id: "part.popup", reason: "required" }])).toThrow(/not a mapped optional part/)
  })
})

/** Removes a part's element; a group's children move up to its parent (a consumer may omit the group). */
function without(tree: ElementSpec, part: string): ElementSpec {
  const hoist = part === "part.group" || part === "part.radio-group"
  const children = (tree.children ?? []).flatMap((c) => (c.part === part ? (hoist ? (c.children ?? []).map((g) => without(g, part)) : []) : [without(c, part)]))
  return { ...tree, children }
}
const partsOf = (t: ElementSpec): string[] => [...(t.part ? [t.part] : []), ...(t.children ?? []).flatMap(partsOf)]

describe("fixed parts: exhaustive independence", () => {
  for (const [name, load, extra] of [["dropdown-menu", loadDropdownMenuCode, ["part.checkbox-indicator", "part.radio-indicator"]], ["context-menu", loadContextMenuCode, []]] as const)
    it(`${name}: removing any fixed part changes no compared value of another part, in every enumerated assignment`, async () => {
      const code: MenuCode = await (load as (r: string) => Promise<MenuCode>)(repo)
      const contract = json(`contracts/components/${name}.json`)
      const scope = enumerationScope(contract, json("contracts/configurations/shadgentic.json"), json("bindings/code/website.json"), [], [...MENU_FIXED_PARTS, ...extra.map((id) => ({ id, reason: "r" }))])
      const e = code.elementsEvaluator()
      const keys = MENU_PROPERTIES.map(([p, q]) => [p, `${p}|${q}`] as const)
      let checked = 0
      for (const a of assignmentsOf(contract, scope)) {
        const state = { dark: a.contexts.get("sg.config.axis.color-mode") === "sg.config.color-mode.dark", dir: a.contexts.get("sg.config.axis.direction") === "sg.config.direction.rtl" ? "rtl" : "ltr" } as CodeState
        const full = menuTree(code, menuShapeOf(a))
        const present = e.elements(full, state)
        for (const f of scope.fixedParts!) {
          const reduced = without(full, f.id)
          const remaining = new Set(partsOf(reduced))
          const m = e.elements(reduced, state)
          for (const [p, k] of keys) if (remaining.has(p) && JSON.stringify(m.get(k)) !== JSON.stringify(present.get(k))) throw new Error(`${name}: removing ${f.id} changes ${k}`)
          checked++
        }
      }
      expect(checked).toBe(4608 * scope.fixedParts!.length)
    }, 120_000)
})

describe("code parity", () => {
  it("dropdown menu: nothing differs; the destructive highlight reads the alpha destructive tokens (selection item paddings are logical)", async () => {
    const r = dropdownMenuCodeReport(loadCodeInputs(root, "dropdown-menu"), await loadDropdownMenuCode(repo))
    expect([(r.coverage as Obj).assignments, r.unsupportedSelectors]).toEqual([4608, ["@media (forced-colors: active) .outline-hidden"]])
    expect(distinct(r)).toEqual([])
  })

  it("context menu: the same, and its sub-trigger's open-state accent never applies", async () => {
    const r = contextMenuCodeReport(loadCodeInputs(root, "context-menu"), await loadContextMenuCode(repo))
    expect((r.coverage as Obj).assignments).toBe(4608)
    expect(distinct(r)).toEqual(["part.sub-trigger background-color mismatch", "part.sub-trigger foreground-color mismatch"])
    for (const i of (r.issues as Obj[]).filter((x) => x.value === "mismatch" && x.part === "part.sub-trigger")) for (const e of i.examples) expect(e).toContain("submenu-open")
  })

  it("every resolved placement yields the same values; inset paddings are logical (ps-7)", async () => {
    for (const load of [loadDropdownMenuCode, loadContextMenuCode]) {
      const r = (load === loadDropdownMenuCode ? dropdownMenuCodeReport : contextMenuCodeReport)(loadCodeInputs(root, load === loadDropdownMenuCode ? "dropdown-menu" : "context-menu"), await load(repo))
      const values = (r.representative as Obj).values as Obj[]
      expect(values.filter((v) => v.scenario === "resolved placement").every((v) => v.status === "same")).toBe(true)
      const inset = (dir: string) => values.find((v) => v.scenario === "inset" && v.dir === dir)!["part.item"]
      expect([inset("ltr"), inset("rtl")]).toEqual([['{"kind":"length","px":28}', '{"kind":"length","px":6}'], ['{"kind":"length","px":28}', '{"kind":"length","px":6}']])
    }
  })

  it("memoized and uncached evaluations are identical", async () => {
    for (const [load, report, name] of [[loadDropdownMenuCode, dropdownMenuCodeReport, "dropdown-menu"], [loadContextMenuCode, contextMenuCodeReport, "context-menu"]] as const) {
      const code = await load(repo)
      const inputs = loadCodeInputs(root, name)
      expect(JSON.stringify(report(inputs, code)), name).toBe(JSON.stringify(report(inputs, code, { memoize: false })))
    }
  }, 120_000)
})

describe("Figma parity", () => {
  it("both menus: the highlighted shortcut matches the contract (DSC-117 resolved); destructive is a gamut approximation; popup and indicator colors are not observed", () => {
    for (const n of ["dropdown-menu", "context-menu"]) {
      const r = menuFigmaReport(loadComponentInputs(root, n))
      expect(distinct(r), n).toEqual(["part.checkbox-indicator foreground-color unsupported", "part.item background-color approximation", "part.item foreground-color approximation", "part.popup foreground-color unsupported", "part.radio-indicator foreground-color unsupported", "part.sub-popup foreground-color unsupported"])
      expect([(r.observationScope as Obj).coverage.complete, (r.anatomy as Obj).problems]).toEqual([true, []])
      expect(JSON.stringify(menuFigmaReport(loadComponentInputs(root, n)))).toBe(JSON.stringify(r))
    }
  })
})
