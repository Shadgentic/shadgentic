import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import type { ElementSpec } from "../src/code/component-code.ts"
import { SIDES } from "../src/components/overlay.ts"
import { loadSelectCode, SELECT_FIXED_PARTS, SELECT_FIXED_PROPS, SELECT_PROPERTIES, selectCodeReport, selectFigmaReport, selectShapeOf, selectTree } from "../src/components/select.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { assignmentsOf, enumerationScope } from "../src/parity/enumeration.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ui = (n: string) => readFileSync(join(repo, `apps/website/src/components/ui/${n}.tsx`), "utf8")
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const attrs = (file: string) => readFileSync(join(base, `select/${file}`), "utf8").match(/"data-[a-z-]+"/g)
const distinct = (r: { issues: { part: string; property: string; value: string }[] }) => [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()
const stateOf = (a: Obj) => ({ dark: a.contexts.get("sg.config.axis.color-mode") === "sg.config.color-mode.dark", dir: a.contexts.get("sg.config.axis.direction") === "sg.config.direction.rtl" ? "rtl" : "ltr" }) as CodeState
const scope = () => enumerationScope(json("contracts/components/select.json"), json("contracts/configurations/shadgentic.json"), json("bindings/code/website.json"), SELECT_FIXED_PROPS, SELECT_FIXED_PARTS)

describe("upstream, primitives and Base UI", () => {
  it("verifies the lock entry; Select wraps Base UI Select only and composes no other component", () => {
    const f = (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === "apps/website/src/components/ui/select.tsx")!
    expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    const imports = [...ui("select").matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports).toEqual(["react", "@base-ui/react/select", "cn", "lucide-react"])
  })

  it("Base UI Select declares the trigger, value, item and popup attributes the composed tree uses", () => {
    expect(attrs("trigger/SelectTriggerDataAttributes.d.ts")).toEqual(['"data-popup-open"', '"data-pressed"', '"data-disabled"', '"data-readonly"', '"data-popup-side"', '"data-required"', '"data-valid"', '"data-invalid"', '"data-touched"', '"data-dirty"', '"data-filled"', '"data-focused"', '"data-placeholder"'])
    expect(attrs("value/SelectValueDataAttributes.d.ts")).toEqual(['"data-placeholder"'])
    expect(attrs("item/SelectItemDataAttributes.d.ts")).toEqual(['"data-selected"', '"data-highlighted"', '"data-disabled"'])
    expect(attrs("popup/SelectPopupDataAttributes.d.ts")).toEqual(['"data-open"', '"data-closed"', '"data-starting-style"', '"data-ending-style"', '"data-side"', '"data-align"'])
    // With alignItemWithTrigger active the rendered side is "none".
    expect(readFileSync(join(base, "select/positioner/SelectPositioner.js"), "utf8")).toContain("const renderedSide = alignItemWithTriggerActive ? 'none' : positioning.side;")
  })
})

/** Removes a part's element; a group's children move up to its parent (a consumer may omit the group). */
function without(tree: ElementSpec, part: string): ElementSpec {
  const hoist = part === "part.group"
  const children = (tree.children ?? []).flatMap((c) => (c.part === part ? (hoist ? (c.children ?? []).map((g) => without(g, part)) : []) : [without(c, part)]))
  return { ...tree, children }
}
const partsOf = (t: ElementSpec): string[] => [...(t.part ? [t.part] : []), ...(t.children ?? []).flatMap(partsOf)]
const differs = (x: Map<string, unknown>, y: Map<string, unknown>, parts?: Set<string>) => SELECT_PROPERTIES.find(([p, q]) => (!parts || parts.has(p)) && JSON.stringify(x.get(`${p}|${q}`)) !== JSON.stringify(y.get(`${p}|${q}`)))

describe("fixed dimensions: exhaustive independence", () => {
  it("every requested side and align, aligned with the trigger or not, changes no compared value, in every enumerated assignment", async () => {
    const code = await loadSelectCode(repo)
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/select.json"), scope())) {
      const s = selectShapeOf(a)
      const reference = e.elements(selectTree(code, s), stateOf(a))
      for (const aligned of [true, false])
        for (const side of SIDES)
          for (const align of ["start", "center", "end"]) {
            const d = differs(e.elements(selectTree(code, { ...s, aligned, side, align }), stateOf(a)), reference)
            if (d) throw new Error(`${side}/${align}/${aligned} changes ${d.join("|")}`)
          }
      checked++
    }
    expect(checked).toBe(4096)
  }, 120_000)

  it("removing any fixed part changes no compared value of another part, in every enumerated assignment", async () => {
    const code = await loadSelectCode(repo)
    const sc = scope()
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/select.json"), sc)) {
      const full = selectTree(code, selectShapeOf(a))
      const present = e.elements(full, stateOf(a))
      for (const f of sc.fixedParts!) {
        const reduced = without(full, f.id)
        const d = differs(e.elements(reduced, stateOf(a)), present, new Set(partsOf(reduced)))
        if (d) throw new Error(`removing ${f.id} changes ${d.join("|")}`)
        checked++
      }
    }
    expect(checked).toBe(4096 * SELECT_FIXED_PARTS.length)
  }, 120_000)
})

describe("code parity", () => {
  it("everything matches in both directions (the trigger's and items' paddings are logical)", async () => {
    const r = selectCodeReport(loadCodeInputs(root, "select"), await loadSelectCode(repo))
    expect([(r.coverage as Obj).assignments, (r.coverage as Obj).stateCombinations, r.fixedProps, r.unsupportedSelectors]).toEqual([4096, 512, SELECT_FIXED_PROPS, ['.\\[\\&\\>\\.sr-only\\]\\:w-auto > .sr-only', "@media (forced-colors: active) .outline-hidden"]])
    // The selected value reads the trigger's text token (inherited from the trigger); the placeholder's is declared.
    expect(distinct(r)).toEqual([])
    const values = (r.representative as Obj).values as Obj[]
    expect(values.filter((v) => v.scenario === "requested placement").map((v) => v.status)).toEqual(Array(36).fill("same"))
    expect(values.find((v) => v.scenario === "second selected item (multiple)")!.status).toBe("same")
    // In an invalid Field the selected value turns destructive (inherited); the placeholder stays muted.
    const field = values.filter((v) => v.scenario === "trigger in an invalid Field")
    expect(field[0]!.inField.value).toContain("0.577,0.245,27.325")
    expect(field[1]!.inField.value).toBe(field[1]!.alone.value)
  })

  it("memoized and uncached evaluations are identical", async () => {
    const code = await loadSelectCode(repo)
    const inputs = loadCodeInputs(root, "select")
    expect(JSON.stringify(selectCodeReport(inputs, code))).toBe(JSON.stringify(selectCodeReport(inputs, code, { memoize: false })))
  }, 120_000)
})

describe("Figma parity", () => {
  it("the trigger's fill matches the contract (DSC-046 resolved; its dark invalid border, DSC-047, matches the agreed Figma value); the icon, indicator and popup colors are unobserved; SelectContent bound with its approved deviation; deterministic", () => {
    const r = selectFigmaReport(loadComponentInputs(root, "select"))
    expect(distinct(r)).toEqual(["part.icon foreground-color unsupported", "part.item-indicator foreground-color unsupported", "part.popup foreground-color unsupported", "part.trigger border-color approximation", "part.trigger ring-color approximation"])
    // SelectContent's platform-only scrollable option (DSC-122, approved deviation) stays undecoded.
    expect([(r.observationScope as Obj).coverage.incomplete, (r.anatomy as Obj).problems]).toEqual([["SelectContent: 2 variant(s) not decoded", "1 unsupported option(s)"], []])
    expect(JSON.stringify(selectFigmaReport(loadComponentInputs(root, "select")))).toBe(JSON.stringify(r))
  })
})
