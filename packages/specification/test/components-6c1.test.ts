import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { createCascade, selectorAlternatives, type CodeState } from "../src/code/cascade.ts"
import { componentCode } from "../src/code/component-code.ts"
import { parseCompiled } from "../src/code/tailwind.ts"
import { checkboxCodeReport, checkboxFigmaReport, checkboxTree, loadCheckboxCode } from "../src/components/checkbox.ts"
import { belowMdFontSize, inputCodeReport, inputFigmaReport, loadInputCode } from "../src/components/input.ts"
import { loadRadioGroupCode, radioGroupCodeReport, radioGroupFigmaReport, radioGroupTree } from "../src/components/radio-group.ts"
import { loadComponentInputs } from "../src/components/shared.ts"
import { loadSwitchCode, switchCodeReport, switchFigmaReport, switchTree } from "../src/components/switch.ts"
import { textControlTree } from "../src/components/text-control.ts"
import { loadTextareaCode, textareaCodeReport, textareaFigmaReport } from "../src/components/textarea.ts"
import type { CanonicalAssignment } from "../src/parity/enumeration.ts"
import { asInstalled, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const lock = JSON.parse(readFileSync(join(root, "upstream.lock.json"), "utf8"))
const base = dirname(createRequire(join(repo, "apps/website/package.json")).resolve("@base-ui/react/package.json"))
const LTR = { dark: false, dir: "ltr", focusVisible: false, invalid: false, disabled: false } as CodeState
const val = (m: Map<string, Obj | undefined>, k: string) => m.get(k)?.value as Obj | undefined
/** A hand-built assignment from variable values (state:…, prop:…, part:…). */
const assignment = (props: Record<string, string>, vars: Record<string, unknown>): CanonicalAssignment =>
  ({ props: new Map(Object.entries(props)), variables: new Map(Object.entries(vars)), contexts: new Map(), states: new Set() }) as unknown as CanonicalAssignment
const parts = { "part:part.placeholder": true, "part:part.file-button": true }

describe("upstream", () => {
  it("verifies the five lock entries; Radio Group is reproduced at the pinned commit", () => {
    // Switch carries an approved functional fix on top of the token reading: the checked offset mirrors right to left (OI-063).
    for (const n of ["input", "textarea", "checkbox", "switch", "radio-group"]) {
      const f = (lock.upstreams[0].files as Obj[]).find((x) => x.local.path === `apps/website/src/components/ui/${n}.tsx`)!
      expect([f.reproduction.status, f.install.status, asInstalled(f), f.api.unresolved]).toEqual(["verified", "identical", n === "switch" ? "functional-extension" : "untouched", 0])
    }
    expect((lock.upstreams[0].files as Obj[]).find((x) => x.local.path.endsWith("/radio-group.tsx"))!.reproduction.ranAt).toBeUndefined()
  })

  it("Base UI 1.9.0 renders span roots for Checkbox, Switch and Radio, and indeterminate replaces data-checked", () => {
    expect(JSON.parse(readFileSync(join(base, "package.json"), "utf8")).version).toBe("1.9.0")
    for (const f of ["checkbox/root/CheckboxRoot.js", "switch/root/SwitchRoot.js", "radio/root/RadioRoot.js"]) expect(readFileSync(join(base, f), "utf8")).toMatch(/nativeButton = false/)
    const mapping = readFileSync(join(base, "checkbox/utils/getCheckboxStateAttributesMapping.js"), "utf8")
    expect(mapping).toContain("if (state.indeterminate)")
    expect(readFileSync(join(base, "checkbox/root/CheckboxRoot.js"), "utf8")).toContain("'aria-checked': computedIndeterminate ? 'mixed' : computedChecked")
    expect(readFileSync(join(base, "checkbox/indicator/CheckboxIndicator.js"), "utf8")).toContain("rootState.checked || rootState.indeterminate")
  })
})

describe("cascade capabilities", () => {
  it("splits selector lists at top-level commas only", () => {
    expect(selectorAlternatives(".a:where([data-state=\"checked\"]), .a:where([data-checked]:not([data-checked=\"false\"]))")).toHaveLength(2)
    expect(selectorAlternatives(".a:not(:where([x]), :where([y]))")).toHaveLength(1)
  })

  it("evaluates a media query only when it is a declared assumption", () => {
    const css = parseCompiled(`@layer utilities { @media (width >= 48rem) { .md\\:text-sm { font-size: 14px; } } }`)
    expect(createCascade(css).unsupported).toEqual(["@media (width >= 48rem) .md\\:text-sm"])
    expect(createCascade(css, { media: ["media (width >= 48rem)"] }).unsupported).toEqual([])
  })

  it("keeps every existing component's media query unsupported (Alert md:text-pretty)", async () => {
    const code = await componentCode(repo, [["md:text-pretty"]])
    expect(code.unsupportedSelectors).toEqual(["@media (width >= 48rem) .md\\:text-pretty"])
  })
})

describe("element-tree evaluation", () => {
  it("Input: placeholder and file button pseudo-elements; text-sm from md, text-base below", async () => {
    const code = await loadInputCode(repo)
    const m = code.elements(textControlTree(code, "input", assignment({}, parts)), LTR)
    expect(val(m, "part.placeholder|foreground-color")?.kind).toBe("color")
    expect([val(m, "part.file-button|height")?.px, val(m, "part.file-button|font-weight")?.n, val(m, "part.root|font-size")?.px]).toEqual([24, 500, 14])
    expect(belowMdFontSize(code, "input")).toBe(16)
    const disabled = code.elements(textControlTree(code, "input", assignment({}, parts)), { ...LTR, disabled: true })
    expect(val(disabled, "part.root|opacity")).toEqual({ kind: "percent", p: 50 })
  })

  it("Checkbox: indeterminate keeps the unchecked box; the indicator mounts while checked or indeterminate", async () => {
    const code = await loadCheckboxCode(repo)
    const at = (vars: Record<string, unknown>) => code.elements(checkboxTree(code, assignment({}, vars)), LTR)
    const checked = at({ "state:state.checked": true })
    const indeterminate = at({ "state:state.checked": true, "prop:prop.indeterminate": true })
    const unchecked = at({})
    expect(val(checked, "part.root|background-color")).not.toEqual(val(unchecked, "part.root|background-color"))
    expect(val(indeterminate, "part.root|background-color")).toEqual(val(unchecked, "part.root|background-color"))
    expect([checked.has("part.indicator|icon-size"), indeterminate.has("part.indicator|icon-size"), unchecked.has("part.indicator|icon-size")]).toEqual([true, true, false])
    expect(val(checked, "part.indicator|icon-size")?.px).toBe(14)
  })

  it("Checkbox and Radio: upstream disabled: rules never match the span root; Switch's data-disabled: does", async () => {
    const cb = await loadCheckboxCode(repo)
    expect(cb.elements(checkboxTree(cb, assignment({}, { "prop:prop.disabled": true })), LTR).get("part.root|opacity")).toBeUndefined()
    const sw = await loadSwitchCode(repo)
    expect(val(sw.elements(switchTree(sw, assignment({ "prop.size": "default" }, { "prop:prop.disabled": true })), LTR), "part.root|opacity")).toEqual({ kind: "percent", p: 50 })
  })

  it("Switch: size reaches the thumb through group/switch; checked through data-checked on both", async () => {
    const code = await loadSwitchCode(repo)
    const at = (size: string, checked: boolean) => code.elements(switchTree(code, assignment({ "prop.size": size }, { "state:state.checked": checked })), LTR)
    expect([val(at("default", false), "part.thumb|width")?.px, val(at("sm", false), "part.thumb|width")?.px, val(at("sm", false), "part.root|width")?.px]).toEqual([16, 12, 24])
    expect(val(at("default", true), "part.root|background-color")).not.toEqual(val(at("default", false), "part.root|background-color"))
  })

  it("Radio Group: exclusive selection in the representative group; the indicator only on the checked item", async () => {
    const code = await loadRadioGroupCode(repo)
    for (const checked of [true, false]) {
      const tree = radioGroupTree(code, assignment({}, { "state:state.checked": checked }))
      expect(tree.children!.filter((c) => c.attrs!["data-checked"] !== undefined)).toHaveLength(1)
      expect(tree.children!.filter((c) => (c.children ?? []).length > 0)).toHaveLength(1)
    }
    const m = code.elements(radioGroupTree(code, assignment({}, { "state:state.checked": true })), LTR)
    expect([val(m, "part.indicator|width")?.px, val(m, "part.root|gap")?.px]).toEqual([8, 8])
  })

  it("memoized and uncached evaluations are identical over every declared scope", async () => {
    for (const [name, load, report] of [
      ["input", loadInputCode, inputCodeReport],
      ["textarea", loadTextareaCode, textareaCodeReport],
      ["checkbox", loadCheckboxCode, checkboxCodeReport],
      ["switch", loadSwitchCode, switchCodeReport],
      ["radio-group", loadRadioGroupCode, radioGroupCodeReport],
    ] as const) {
      const input = loadComponentInputs(root, name)
      const code = await (load as (r: string) => Promise<any>)(repo)
      const m = (report as any)(input, code)
      expect(JSON.stringify(m)).toBe(JSON.stringify((report as any)(input, code, { memoize: false })))
      expect(m.coverage.comparisons).toBe(Object.values(m.value as Record<string, number>).reduce((a, b) => a + b, 0))
    }
  }, 60_000)
})

describe("code parity", () => {
  it("input and textarea: every comparison matches at md and up; the viewport below md is reported", async () => {
    for (const [name, load, report] of [["input", loadInputCode, inputCodeReport], ["textarea", loadTextareaCode, textareaCodeReport]] as const) {
      const r = (report as any)(loadComponentInputs(root, name), await (load as any)(repo))
      expect(r.coverage).toMatchObject({ stateCombinations: 8, assignments: 32 })
      expect(Object.keys(r.value)).toEqual(["match-by-value"])
      expect(r.representative.values[0]).toMatchObject({ scenario: "viewport below md", computed: 16, status: "not-represented" })
    }
  })

  it("checkbox and radio group: disabled opacity is not represented in code (upstream :disabled on a span)", async () => {
    const cb = checkboxCodeReport(loadComponentInputs(root, "checkbox"), await loadCheckboxCode(repo))
    expect(cb.issues.filter((i) => i.value !== "match-by-value").map((i) => [i.part, i.property, i.value, i.side])).toEqual([["part.root", "opacity", "not-represented", "code"]])
    const rg = radioGroupCodeReport(loadComponentInputs(root, "radio-group"), await loadRadioGroupCode(repo))
    expect(rg.issues.filter((i) => i.value === "not-represented").map((i) => [i.part, i.property])).toEqual([["part.item", "opacity"]])
    // Its radii read the radius token (9999 px), so none stays unverified (OI-013 no longer applies here).
    expect(rg.issues.filter((i) => i.value === "unverified")).toEqual([])
  })

  it("switch: every comparison matches (its radii read the radius token); the thumb transform is deferred", async () => {
    const r = switchCodeReport(loadComponentInputs(root, "switch"), await loadSwitchCode(repo))
    expect(Object.keys(r.value).sort()).toEqual(["match-by-value"])
    expect(r.deferred.map((d) => d.context)).toContain("thumb position and motion")
  })
})

describe("report integrity", () => {
  it("no registered report holds an undefined value (the uncached path canonicalizes them)", async () => {
    const { parityProvider } = await import("../src/parity-evidence.ts")
    const p = parityProvider(root)
    const undefinedAt = (o: unknown, at: string): string[] => (o === undefined ? [at] : o === null || typeof o !== "object" ? [] : Object.entries(o).flatMap(([k, v]) => undefinedAt(v, `${at}/${k}`)))
    await p.prepare(p.pairs)
    for (const pair of p.pairs) expect(undefinedAt(p.evaluate(pair.component, pair.binding), `${pair.component}|${pair.binding}`)).toEqual([])
  }, 120_000)
})

describe("Figma parity", () => {
  it("has no anatomy problems for any of the five", () => {
    for (const report of [inputFigmaReport, textareaFigmaReport, checkboxFigmaReport, switchFigmaReport, radioGroupFigmaReport]) {
      const name = report === inputFigmaReport ? "input" : report === textareaFigmaReport ? "textarea" : report === checkboxFigmaReport ? "checkbox" : report === switchFigmaReport ? "switch" : "radio-group"
      expect(report(loadComponentInputs(root, name)).anatomy.problems).toEqual([])
    }
  })

  it("checkbox: Figma draws indeterminate unchecked, as the contract does; the radius matches the contract", () => {
    const r = checkboxFigmaReport(loadComponentInputs(root, "checkbox"))
    const bg = r.issues.filter((i) => i.part === "part.root" && i.property === "background-color" && i.value === "mismatch")
    expect(bg).toEqual([])
    expect(r.issues.filter((i) => i.property === "radius" && i.value === "mismatch")).toEqual([])
  })

  it("textarea: min-height is unsupported in Figma, never a match", () => {
    const r = textareaFigmaReport(loadComponentInputs(root, "textarea"))
    expect(r.issues.find((i) => i.property === "min-height")!.value).toBe("unsupported")
  })
})
