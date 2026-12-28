import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import type { ElementSpec } from "../src/code/component-code.ts"
import { compileClasses } from "../src/code/tailwind.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import {
  loadSonnerCode,
  SONNER_FIXED_PARTS,
  SONNER_FIXED_PROPS,
  SONNER_PROPERTIES,
  SONNER_STYLESHEET,
  SONNER_VARIABLES,
  sonnerCodeReport,
  sonnerShapeOf,
  sonnerTree,
} from "../src/components/sonner.ts"
import { loadToastCode, TOAST_FIXED_PARTS, TOAST_FIXED_PROPS, TOAST_PROPERTIES, toastCodeReport, toastFigmaReport, toastShapeOf, toastTree } from "../src/components/toast.ts"
import { assignmentsOf, enumerationScope } from "../src/parity/enumeration.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const site = join(repo, "apps/website")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ui = (n: string) => readFileSync(join(site, `src/components/ui/${n}.tsx`), "utf8")
const pkg = (p: string) => readFileSync(join(site, "node_modules", p), "utf8")
const distinct = (r: { issues: { part: string; property: string; value: string }[] }) => [...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort()
const stateOf = (a: Obj) => ({ dark: a.contexts.get("sg.config.axis.color-mode") === "sg.config.color-mode.dark", dir: a.contexts.get("sg.config.axis.direction") === "sg.config.direction.rtl" ? "rtl" : "ltr", hover: a.variables.get("state:state.hover") === true }) as CodeState
const lock = (path: string) => (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === path)!

/** Removes a part's element with its subtree. */
function without(tree: ElementSpec, part: string): ElementSpec {
  return { ...tree, children: (tree.children ?? []).filter((c) => c.part !== part).map((c) => without(c, part)) }
}
const partsOf = (t: ElementSpec): string[] => [...(t.part ? [t.part] : []), ...(t.children ?? []).flatMap(partsOf)]

describe("upstream, dependencies and primitives", () => {
  it("verifies both lock entries; Toast renders Base UI 1.9.0 Toast and Button, Sonner configures sonner and next-themes; no new dependency", () => {
    const t = lock("apps/website/src/components/ui/toast.tsx")
    expect([t.reproduction.status, t.install.status, asInstalled(t), t.api.unresolved, t.registry.contentSha256]).toEqual(["verified", "identical", "untouched", 3, "6d85d6762db4d66461a06db4f531a606357a2d8a554f1f094cda4662db7e85bf"])
    const s = lock("apps/website/src/components/ui/sonner.tsx")
    expect([s.reproduction.status, s.install.status, asInstalled(s)]).toEqual(["verified", "identical", "untouched"])
    const imports = (n: string) => [...ui(n).matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports("toast")).toEqual(["react", "@base-ui/react/toast", "cn", "@/components/ui/button", "lucide-react"])
    expect(imports("sonner")).toEqual(["next-themes", "sonner", "lucide-react"])
    const manifest = JSON.parse(readFileSync(join(site, "package.json"), "utf8")).dependencies
    expect([manifest["@base-ui/react"], manifest.cn, manifest.sonner, manifest["next-themes"]]).toEqual(["^1.9.0", "^0.5.2", "^2.0.8", "^0.4.6"])
    expect([JSON.parse(pkg("sonner/package.json")).version, JSON.parse(pkg("next-themes/package.json")).version, JSON.parse(pkg("@base-ui/react/package.json")).version]).toEqual(["2.0.8", "0.4.6", "1.9.0"])
  })

  it("Base UI 1.9.0 Toast exposes the attributes the tree uses: data-expanded, data-limited and data-type on the root, data-expanded and data-behind on the content", () => {
    const attrs = (p: string) => pkg(`@base-ui/react/toast/${p}`).match(/"data-[a-z-]+"/g)
    expect(attrs("root/ToastRootDataAttributes.d.ts")).toEqual(['"data-expanded"', '"data-limited"', '"data-type"', '"data-swiping"', '"data-swipe-direction"', '"data-starting-style"', '"data-ending-style"'])
    expect(attrs("content/ToastContentDataAttributes.d.ts")).toEqual(['"data-expanded"', '"data-behind"'])
  })

  it("Toast and Sonner are independent implementations: different primitives, no shared module, both export a Toaster", () => {
    expect(ui("toast")).not.toMatch(/sonner/)
    expect(ui("sonner")).not.toMatch(/@base-ui|ui\/toast/)
    expect(ui("toast")).toMatch(/export \{\s*Toaster,/)
    expect(ui("sonner")).toMatch(/export \{ Toaster \}/)
  })
})

describe("Sonner: configuration and the external stylesheet", () => {
  it("pins sonner's stylesheet, whose styled-toast rule draws background, color, border and radius with the variables the wrapper sets", () => {
    const css = pkg(SONNER_STYLESHEET.path)
    expect(createHash("sha256").update(css).digest("hex")).toBe(SONNER_STYLESHEET.sha256)
    const rule = /\[data-sonner-toast\]\[data-styled='true'\]\s*\{([^}]*)\}/.exec(css)![1]!
    for (const [declaration, variable] of [["background", "--normal-bg"], ["color", "--normal-text"], ["border", "--normal-border"], ["border-radius", "--border-radius"]]) expect(rule).toMatch(new RegExp(`(^|[;\\s])${declaration}:[^;]*var\\(${variable}\\)`))
    expect(Object.keys(SONNER_VARIABLES)).toEqual(["--normal-bg", "--normal-text", "--normal-border", "--border-radius"])
  })

  it("rich colors, inverted toasts and the dark close button's hover use sonner's own palette, not the mapped variables (DSC-136)", () => {
    const css = pkg(SONNER_STYLESHEET.path)
    expect(css).toMatch(/\[data-rich-colors='true'\]\[data-sonner-toast\]\[data-type='success'\][^{]*\{[^}]*var\(--success-bg\)/)
    expect(css).toMatch(/\[data-sonner-theme='light'\] \[data-sonner-toast\]\[data-invert='true'\]\s*\{[^}]*--normal-bg:\s*#000/)
    expect(css).toMatch(/\[data-close-button\]:hover\s*\{[^}]*var\(--normal-bg-hover\)/)
  })

  it("cn-toast compiles to nothing and no website stylesheet defines it (DSC-135)", async () => {
    const globals = readFileSync(join(site, "src/app/globals.css"), "utf8")
    expect(ui("sonner")).toContain('toast: "cn-toast"')
    expect(globals).not.toContain("cn-toast")
    expect((await compileClasses(site, globals, ["cn-toast", "toaster", "group"])).rules).toEqual([])
  })
})

describe("fixed props and parts: exhaustive independence", () => {
  const toastScope = () => enumerationScope(json("contracts/components/toast.json"), json("contracts/configurations/shadgentic.json"), json("bindings/code/website.json"), TOAST_FIXED_PROPS, TOAST_FIXED_PARTS)
  const sonnerScope = () => enumerationScope(json("contracts/components/sonner.json"), json("contracts/configurations/shadgentic.json"), json("bindings/code/website.json"), SONNER_FIXED_PROPS, SONNER_FIXED_PARTS)

  it("Toast: high priority changes no compared value, and removing any fixed part changes no compared value of another part, in every enumerated assignment", async () => {
    const code = await loadToastCode(repo)
    const e = code.elementsEvaluator()
    let props = 0
    let parts = 0
    for (const a of assignmentsOf(json("contracts/components/toast.json"), toastScope())) {
      const shape = toastShapeOf(a)
      const full = toastTree(code, shape)
      const fixed = e.elements(full, stateOf(a))
      const high = e.elements(toastTree(code, { ...shape, priority: "high" }), stateOf(a))
      for (const [p, q] of TOAST_PROPERTIES) if (JSON.stringify(high.get(`${p}|${q}`)) !== JSON.stringify(fixed.get(`${p}|${q}`))) throw new Error(`high priority changes ${p}|${q}`)
      props++
      for (const f of TOAST_FIXED_PARTS) {
        const reduced = without(full, f.id)
        const remaining = new Set(partsOf(reduced))
        const m = e.elements(reduced, stateOf(a))
        for (const [p, q] of TOAST_PROPERTIES) if (remaining.has(p) && JSON.stringify(m.get(`${p}|${q}`)) !== JSON.stringify(fixed.get(`${p}|${q}`))) throw new Error(`removing ${f.id} changes ${p}|${q}`)
        parts++
      }
    }
    expect([props, parts]).toEqual([768, 768 * TOAST_FIXED_PARTS.length])
  }, 120_000)

  it("Sonner: every theme, position and direction, and removing any fixed part, change no compared value, in every enumerated assignment", async () => {
    const code = await loadSonnerCode(repo)
    const e = code.elementsEvaluator()
    let props = 0
    let parts = 0
    for (const a of assignmentsOf(json("contracts/components/sonner.json"), sonnerScope())) {
      const shape = sonnerShapeOf(a)
      const full = sonnerTree(code, shape)
      const fixed = e.elements(full, stateOf(a))
      const variants = [{ theme: "light" }, { theme: "dark" }, ...["top-left", "top-center", "top-right", "bottom-left", "bottom-center"].map((position) => ({ position })), { dir: "ltr" }, { dir: "rtl" }]
      for (const v of variants) {
        const m = e.elements(sonnerTree(code, { ...shape, ...v }), stateOf(a))
        for (const [p, q] of SONNER_PROPERTIES) if (JSON.stringify(m.get(`${p}|${q}`)) !== JSON.stringify(fixed.get(`${p}|${q}`))) throw new Error(`${JSON.stringify(v)} changes ${p}|${q}`)
        props++
      }
      for (const f of SONNER_FIXED_PARTS) {
        const reduced = without(full, f.id)
        const remaining = new Set(partsOf(reduced))
        const m = e.elements(reduced, stateOf(a))
        for (const [p, q] of SONNER_PROPERTIES) if (remaining.has(p) && JSON.stringify(m.get(`${p}|${q}`)) !== JSON.stringify(fixed.get(`${p}|${q}`))) throw new Error(`removing ${f.id} changes ${p}|${q}`)
        parts++
      }
    }
    expect([props, parts]).toEqual([192 * 9, 192 * SONNER_FIXED_PARTS.length])
  }, 120_000)
})

describe("code parity", () => {
  it("Toast: every compared value matches; the action and close equal Button", async () => {
    const r = toastCodeReport(loadCodeInputs(root, "toast"), await loadToastCode(repo))
    expect([(r.coverage as Obj).assignments, (r.coverage as Obj).comparisons, (r.coverage as Obj).stateCombinations, distinct(r)]).toEqual([768, 15296, 32, []])
    const values = (r.representative as Obj).values as Obj[]
    expect(values.map((v) => v.status)).toEqual(Array(8).fill("same"))
  })

  it("Sonner: the icons' size matches; every mapped variable references the token the contract binds; the theme defaults to system", async () => {
    const r = sonnerCodeReport(loadCodeInputs(root, "sonner"), await loadSonnerCode(repo))
    expect([(r.coverage as Obj).assignments, (r.coverage as Obj).comparisons, distinct(r)]).toEqual([192, 160, []])
    expect(r.unrepresentedClasses).toEqual(["cn-toast", "group", "toaster"])
    const c = r.representative as Obj
    expect([c.coverage, c.stylesheet, c.values.map((v: Obj) => v.status)]).toEqual(["configuration", SONNER_STYLESHEET, Array(6).fill("same")])
    expect(c.values.slice(0, 4).map((v: Obj) => [v.variable, v.declared, v.token])).toEqual([
      ["--normal-bg", "var(--popover)", "sg.token.semantic.popover"],
      ["--normal-text", "var(--popover-foreground)", "sg.token.semantic.popover-foreground"],
      ["--normal-border", "var(--border)", "sg.token.semantic.border"],
      ["--border-radius", "var(--radius)", "sg.token.semantic.radius"],
    ])
  })

  it("memoized and uncached evaluations are identical", async () => {
    const t = await loadToastCode(repo)
    const ti = loadCodeInputs(root, "toast")
    expect(JSON.stringify(toastCodeReport(ti, t))).toBe(JSON.stringify(toastCodeReport(ti, t, { memoize: false })))
    const s = await loadSonnerCode(repo)
    const si = loadCodeInputs(root, "sonner")
    expect(JSON.stringify(sonnerCodeReport(si, s))).toBe(JSON.stringify(sonnerCodeReport(si, s, { memoize: false })))
  })
})

describe("Figma parity", () => {
  it("Figma Toast is bound to Toast only, Sonner has no Figma entry (DSC-001); the title weight matches the contract (DSC-137 resolved); deterministic", () => {
    const sets = json("bindings/figma/shadgentic-library.json").components as Obj[]
    expect(sets.filter((c) => c.use.contract === "sg.component.toast").map((c) => c.set.name)).toEqual(["Toast", "ToastContent", "ToastIcon", "ToastTitle", "ToastDescription", "ToastAction", "ToastClose"])
    expect(sets.filter((c) => c.use.contract === "sg.component.sonner")).toEqual([])
    expect(sets.filter((c) => /^Toast/.test(c.set.name)).every((c) => c.use.contract === "sg.component.toast")).toBe(true)
    const r = toastFigmaReport(loadComponentInputs(root, "toast"))
    expect(distinct(r)).toEqual(["part.close foreground-color unsupported", "part.icon foreground-color approximation", "part.icon foreground-color unsupported", "part.toast foreground-color unsupported"])
    expect([(r.coverage as Obj).variants, (r.coverage as Obj).comparisons, (r.anatomy as Obj).problems, (r.observationScope as Obj).coverage.incomplete]).toEqual([36, 5024, [], []])
    expect(JSON.stringify(toastFigmaReport(loadComponentInputs(root, "toast")))).toBe(JSON.stringify(r))
  })

  it("every Toast set was captured completely", () => {
    for (const n of ["toast", "toastcontent", "toasticon", "toasttitle", "toastdescription", "toastaction", "toastclose"]) {
      const s = json(`evidence/figma/components/${n}.snapshot.json`)
      expect([n, s.completeness.cartesian, s.completeness.variants === s.completeness.expected]).toEqual([n, true, true])
    }
  })
})
