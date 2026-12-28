import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import type { ElementSpec } from "../src/code/component-code.ts"
import { COMBOBOX_FIXED_PARTS, COMBOBOX_FIXED_PROPS, COMBOBOX_PROPERTIES, comboboxCodeReport, comboboxFigmaReport, comboboxShapeOf, comboboxTree, loadComboboxCode } from "../src/components/combobox.ts"
import { SIDES } from "../src/components/overlay.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { assignmentsOf, enumerationScope } from "../src/parity/enumeration.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ui = (n: string) => readFileSync(join(repo, `apps/website/src/components/ui/${n}.tsx`), "utf8")
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const attrs = (file: string) => readFileSync(join(base, `combobox/${file}`), "utf8").match(/"data-[a-z-]+"/g)
const distinct = (r: { issues: { part: string; property: string; value: string }[] }) => [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()
const stateOf = (a: Obj) => ({ dark: a.contexts.get("sg.config.axis.color-mode") === "sg.config.color-mode.dark", dir: a.contexts.get("sg.config.axis.direction") === "sg.config.direction.rtl" ? "rtl" : "ltr" }) as CodeState
const scope = () => enumerationScope(json("contracts/components/combobox.json"), json("contracts/configurations/shadgentic.json"), json("bindings/code/website.json"), COMBOBOX_FIXED_PROPS, COMBOBOX_FIXED_PARTS)

describe("upstream, primitives and Base UI", () => {
  it("verifies the lock entry; Combobox wraps Base UI Combobox and renders Input Group and Button", () => {
    const f = (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === "apps/website/src/components/ui/combobox.tsx")!
    expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    const imports = [...ui("combobox").matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports).toEqual(["react", "@base-ui/react", "cn", "@/components/ui/button", "@/components/ui/input-group", "lucide-react"])
    // ComboboxClear is internal: rendered by ComboboxInput's showClear, not exported.
    expect(/export \{[^}]*ComboboxClear/.test(ui("combobox"))).toBe(false)
  })

  it("Base UI Combobox declares the item, input, trigger and popup attributes the composed tree uses", () => {
    expect(attrs("item/ComboboxItemDataAttributes.d.ts")).toEqual(['"data-selected"', '"data-highlighted"', '"data-disabled"'])
    expect(attrs("popup/ComboboxPopupDataAttributes.d.ts")).toContain('"data-empty"')
    expect(attrs("input/ComboboxInputDataAttributes.d.ts")).toEqual(expect.arrayContaining(['"data-popup-open"', '"data-pressed"', '"data-disabled"', '"data-list-empty"']))
    expect(attrs("trigger/ComboboxTriggerDataAttributes.d.ts")).toEqual(expect.arrayContaining(['"data-popup-open"', '"data-pressed"', '"data-placeholder"']))
  })
})

/** Removes a part's element; a group's children move up to its parent (a consumer may omit the group). */
function without(tree: ElementSpec, part: string): ElementSpec {
  const hoist = part === "part.group"
  const children = (tree.children ?? []).flatMap((c) => (c.part === part ? (hoist ? (c.children ?? []).map((g) => without(g, part)) : []) : [without(c, part)]))
  return { ...tree, children }
}
const partsOf = (t: ElementSpec): string[] => [...(t.part ? [t.part] : []), ...(t.children ?? []).flatMap(partsOf)]
const differs = (x: Map<string, unknown>, y: Map<string, unknown>, parts?: Set<string>) => COMBOBOX_PROPERTIES.find(([p, q]) => (!parts || parts.has(p)) && JSON.stringify(x.get(`${p}|${q}`)) !== JSON.stringify(y.get(`${p}|${q}`)))

describe("fixed dimensions: exhaustive independence", () => {
  it("every requested side and align changes no compared value, in every enumerated assignment", async () => {
    const code = await loadComboboxCode(repo)
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/combobox.json"), scope())) {
      const s = comboboxShapeOf(a)
      const reference = e.elements(comboboxTree(code, s), stateOf(a))
      for (const side of SIDES)
        for (const align of ["start", "center", "end"]) {
          const d = differs(e.elements(comboboxTree(code, { ...s, side, align }), stateOf(a)), reference)
          if (d) throw new Error(`${side}/${align} changes ${d.join("|")}`)
        }
      checked++
    }
    expect(checked).toBe(8192)
  }, 120_000)

  it("removing any fixed part changes no compared value of another part, in every enumerated assignment", async () => {
    const code = await loadComboboxCode(repo)
    const sc = scope()
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/combobox.json"), sc)) {
      const full = comboboxTree(code, comboboxShapeOf(a))
      const present = e.elements(full, stateOf(a))
      for (const f of sc.fixedParts!) {
        const reduced = without(full, f.id)
        const d = differs(e.elements(reduced, stateOf(a)), present, new Set(partsOf(reduced)))
        if (d) throw new Error(`removing ${f.id} changes ${d.join("|")}`)
        checked++
      }
    }
    expect(checked).toBe(8192 * COMBOBOX_FIXED_PARTS.length)
  }, 120_000)
})

describe("code parity", () => {
  it("matches except the physical item and chip padding (right-to-left), the chips' focus-within ring (unsupported) and the disabled chip's dimming (DSC-124)", async () => {
    const r = comboboxCodeReport(loadCodeInputs(root, "combobox"), await loadComboboxCode(repo))
    expect([(r.coverage as Obj).assignments, (r.coverage as Obj).partCombinations, (r.coverage as Obj).stateCombinations, r.fixedProps]).toEqual([8192, 4, 512, COMBOBOX_FIXED_PROPS])
    expect(r.unsupportedSelectors).toEqual(expect.arrayContaining([".focus-within\\:border-ring:focus-within", ".focus-within\\:ring-3:focus-within", ".focus-within\\:ring-ring\\/50:focus-within"]))
    expect(distinct(r)).toEqual([
      "part.chip opacity not-represented", "part.chip padding-inline-end mismatch", "part.chip padding-inline-start mismatch",
      "part.chips border-color mismatch", "part.chips ring-color not-represented", "part.chips ring-width not-represented",
      "part.item padding-inline-end mismatch", "part.item padding-inline-start mismatch",
    ])
    const issues = r.issues as Obj[]
    for (const i of issues.filter((x) => x.value === "mismatch" && /padding/.test(x.property))) for (const e of i.examples) expect(e).toContain("/rtl/")
    for (const i of issues.filter((x) => x.part === "part.chips" && x.value !== "match-by-value")) for (const e of i.examples) expect(e).toContain("focus-visible")
    for (const i of issues.filter((x) => x.part === "part.chip" && x.property === "opacity")) for (const e of i.examples) expect(e).toContain("disabled")
    const values = (r.representative as Obj).values as Obj[]
    expect(values.filter((v) => v.scenario === "requested placement").map((v) => v.status)).toEqual(Array(18).fill("same"))
    expect(values.filter((v) => v.scenario === "ComboboxInput's input group against Input Group's root").map((v) => v.status)).toEqual(["same", "same", "same", "same"])
  })

  it("memoized and uncached evaluations are identical", async () => {
    const code = await loadComboboxCode(repo)
    const inputs = loadCodeInputs(root, "combobox")
    expect(JSON.stringify(comboboxCodeReport(inputs, code))).toBe(JSON.stringify(comboboxCodeReport(inputs, code, { memoize: false })))
  }, 120_000)
})

describe("Figma parity", () => {
  it("chip, item and popup ring geometry match the contract; the chips' fills match and their invalid ring color is an approximation (light/dark field variables); unobserved colors are unsupported; ComboboxInput bound with its approved deviation; deterministic", () => {
    const r = comboboxFigmaReport(loadComponentInputs(root, "combobox"))
    expect(distinct(r)).toEqual([
      "part.chips border-color approximation", "part.chips ring-color approximation",
      "part.item-indicator foreground-color unsupported", "part.popup foreground-color unsupported", "part.trigger-icon foreground-color unsupported",
    ])
    // ComboboxInput's platform-only value=filled option (DSC-126, approved deviation) stays undecoded.
    expect([(r.observationScope as Obj).coverage.incomplete, (r.anatomy as Obj).problems]).toEqual([["ComboboxInput: 8 variant(s) not decoded", "1 unsupported option(s)"], []])
    expect(JSON.stringify(comboboxFigmaReport(loadComponentInputs(root, "combobox")))).toBe(JSON.stringify(r))
  })
})
