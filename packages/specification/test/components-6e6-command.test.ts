import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"
import { COMMAND_FIXED_PARTS, COMMAND_PROPERTIES, commandCodeReport, commandFigmaReport, commandShapeOf, commandTree, loadCommandCode } from "../src/components/command.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { assignmentsOf, enumerationScope } from "../src/parity/enumeration.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ui = (n: string) => readFileSync(join(repo, `apps/website/src/components/ui/${n}.tsx`), "utf8")
const distinct = (r: { issues: { part: string; property: string; value: string }[] }) => [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()
const stateOf = (a: Obj) => ({ dark: a.contexts.get("sg.config.axis.color-mode") === "sg.config.color-mode.dark", dir: a.contexts.get("sg.config.axis.direction") === "sg.config.direction.rtl" ? "rtl" : "ltr" }) as CodeState
const LTR = { dark: false, dir: "ltr" } as CodeState

describe("upstream, dependency and primitives", () => {
  it("verifies the lock entry; Command wraps cmdk (not Base UI) and renders Dialog and Input Group", () => {
    const f = (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === "apps/website/src/components/ui/command.tsx")!
    expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", "untouched", 0])
    const imports = [...ui("command").matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports).toEqual(["react", "cmdk", "cn", "@/components/ui/dialog", "@/components/ui/input-group", "lucide-react"])
  })

  it("installs cmdk 1.1.1 exactly as reviewed, with the dependency decision recorded", () => {
    const pkg = JSON.parse(readFileSync(join(repo, "apps/website/node_modules/cmdk/package.json"), "utf8"))
    expect([pkg.version, pkg.license]).toEqual(["1.1.1", "MIT"])
    expect(readFileSync(join(repo, "pnpm-lock.yaml"), "utf8")).toContain("cmdk@1.1.1:\n    resolution: {integrity: sha512-Vsv7kFaXm+ptHDMZ7izaRsP70GgrW9NBNGswt9OZaVBLlE0SNpDq8eu/VGXyF9r7M0azK3Wy7OlYXsuyYLFzHg==}")
    const decision = (json("inventory/classification.json").dependencies as Obj[]).find((d) => d.package === "cmdk")
    expect(decision).toEqual({ package: "cmdk", components: ["sg.component.command"], decision: "installed" })
  })
})

describe("evaluator: cmdk part attributes (Step 6e-6)", () => {
  it("reads [cmdk-*] attribute tests on descendants in composed trees: the group heading, not its siblings or the group", async () => {
    const code = await componentCode(repo, [["**:[[cmdk-group-heading]]:px-2"]], undefined, { composition: true })
    const tree: ElementSpec = { tag: "body", classes: [], children: [{ part: "part.group", tag: "div", classes: ["**:[[cmdk-group-heading]]:px-2"], children: [{ part: "part.heading", tag: "div", classes: [], attrs: { "cmdk-group-heading": "" } }, { part: "part.items", tag: "div", classes: [] }] }] }
    const m = code.elements(tree, LTR)
    expect([m.get("part.heading|padding-inline-start")?.value, m.get("part.items|padding-inline-start")?.value, m.get("part.group|padding-inline-start")?.value]).toEqual([{ kind: "length", px: 8 }, undefined, undefined])
    expect(code.unsupportedSelectors).toEqual([])
  })
})

/**
 * Removes a part's element; the list's children move up to its parent (a consumer may omit the list).
 */
function without(tree: ElementSpec, part: string): ElementSpec {
  const hoist = part === "part.list"
  const children = (tree.children ?? []).flatMap((c) => (c.part === part ? (hoist ? (c.children ?? []).map((g) => without(g, part)) : []) : [without(c, part)]))
  return { ...tree, children }
}
const partsOf = (t: ElementSpec): string[] => [...(t.part ? [t.part] : []), ...(t.children ?? []).flatMap(partsOf)]

describe("fixed parts: exhaustive independence", () => {
  it("removing any fixed part changes no compared value of another part, in every enumerated assignment", async () => {
    const code = await loadCommandCode(repo)
    const sc = enumerationScope(json("contracts/components/command.json"), json("contracts/configurations/shadgentic.json"), json("bindings/code/website.json"), [], COMMAND_FIXED_PARTS)
    const e = code.elementsEvaluator()
    let checked = 0
    for (const a of assignmentsOf(json("contracts/components/command.json"), sc)) {
      const full = commandTree(code, commandShapeOf(a))
      const present = e.elements(full, stateOf(a))
      for (const f of sc.fixedParts!) {
        const reduced = without(full, f.id)
        const remaining = new Set(partsOf(reduced))
        const m = e.elements(reduced, stateOf(a))
        for (const [p, q] of COMMAND_PROPERTIES) if (remaining.has(p) && JSON.stringify(m.get(`${p}|${q}`)) !== JSON.stringify(present.get(`${p}|${q}`))) throw new Error(`removing ${f.id} changes ${p}|${q}`)
        checked++
      }
    }
    expect(checked).toBe(512 * COMMAND_FIXED_PARTS.length)
  }, 120_000)
})

describe("code parity", () => {
  it("every compared value matches; CommandInput's group keeps no focus style (DSC-127)", async () => {
    const r = commandCodeReport(loadCodeInputs(root, "command"), await loadCommandCode(repo))
    expect([(r.coverage as Obj).assignments, (r.coverage as Obj).partCombinations, (r.coverage as Obj).stateCombinations, distinct(r)]).toEqual([512, 4, 32, []])
    // The group's focus rules key on [data-slot=input-group-control]; cmdk's input is data-slot=command-input.
    expect(ui("input-group")).toContain("has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:border-input-border-focus")
    expect(ui("command")).not.toContain("InputGroupInput")
    const values = (r.representative as Obj).values as Obj[]
    expect(values.find((v) => v.scenario === "CommandDialog's content against Dialog's content" && !v.dark)!["padding-block"]).toEqual({ command: JSON.stringify({ kind: "length", px: 0 }), dialog: JSON.stringify({ kind: "length", px: 16 }) })
  })

  it("memoized and uncached evaluations are identical", async () => {
    const code = await loadCommandCode(repo)
    const inputs = loadCodeInputs(root, "command")
    expect(JSON.stringify(commandCodeReport(inputs, code))).toBe(JSON.stringify(commandCodeReport(inputs, code, { memoize: false })))
  })
})

describe("Figma parity", () => {
  it("the input wrapper's padding, the input fills and the selected shortcut match the contract (DSC-128's root border stays); unobservable values are unsupported; deterministic", () => {
    const r = commandFigmaReport(loadComponentInputs(root, "command"))
    expect(distinct(r)).toEqual([
      "part.group foreground-color unsupported", "part.input font-size unsupported",
      "part.item font-size unsupported", "part.item radius unsupported", "part.root foreground-color unsupported",
    ])
    expect([(r.observationScope as Obj).coverage.incomplete, (r.anatomy as Obj).problems]).toEqual([[], []])
    expect(JSON.stringify(commandFigmaReport(loadComponentInputs(root, "command")))).toBe(JSON.stringify(r))
  })
})
