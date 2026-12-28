import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { BUTTON_SOURCE } from "../src/components/input-group.ts"
import { INPUT_SOURCE } from "../src/components/input.ts"
import { loadQuestionnaireCode, QUESTIONNAIRE_CHOICE_STRUCTURE, QUESTIONNAIRE_DESCENDANTS, QUESTIONNAIRE_FIXED_PARTS, QUESTIONNAIRE_PACKAGES, QUESTIONNAIRE_PROPERTIES, QUESTIONNAIRE_SOURCES, questionnaireCodeReport, questionnaireFigmaReport, questionnaireTree, type QuestionnaireShape } from "../src/components/questionnaire.ts"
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
const value = (m: Map<string, any>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const BASE: QuestionnaireShape = { shortcuts: "letters", variant: "default", size: "default", multiple: false, checked: false, invalid: false, disabled: false, focus: false }
const LIGHT = { dark: false, dir: "ltr" } as CodeState

describe("upstream, package and implementation relationships", () => {
  it("locks questionnaire.tsx as reproduced, installed identically (through the CLI's import, icon and heading-font transforms) and untouched", () => {
    const l = lock("apps/website/src/components/ui/questionnaire.tsx")
    expect([l.reproduction.status, l.install.status, asInstalled(l), l.api.unresolved, l.reproduction.outputSha256 === l.registry.contentSha256]).toEqual(["verified", "identical", "untouched", 0, true])
    const imports = [...file("components/ui/questionnaire.tsx").matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports).toEqual(["react", "@shadcn/react/questionnaire", "cn", "@/components/ui/button", "lucide-react"])
    expect(file("components/ui/questionnaire.tsx")).not.toMatch(/dangerouslySetInnerHTML|innerHTML|eval\(|new Function/)
  })

  it("pins @shadcn/react exactly at the reviewed 0.3.1 (no range), with no runtime dependencies", () => {
    const manifest = JSON.parse(readFileSync(join(site, "package.json"), "utf8"))
    expect(manifest.dependencies["@shadcn/react"]).toBe("0.3.1")
    const installed = JSON.parse(readFileSync(join(site, "node_modules/@shadcn/react/package.json"), "utf8"))
    expect([installed.version, installed.license, installed.dependencies ?? null]).toEqual(["0.3.1", "MIT", null])
    expect(readFileSync(join(repo, "pnpm-lock.yaml"), "utf8")).toContain("'@shadcn/react@0.3.1':\n    resolution: {integrity: sha512-2gOR0HDMtWeRsCZfNDaU0YDFdgH3zsDQ6lz67Fv/y/qjY9y+R8kJqAn6q56phqv7/zHi0wqURjntrNO9zL7vnQ==}")
    expect(QUESTIONNAIRE_PACKAGES).toEqual(["@shadcn/react"])
  })

  it("styles the actions with Button's buttonVariants and renders its own native inputs, not Checkbox, Radio Group, Field or Input", () => {
    const text = file("components/ui/questionnaire.tsx")
    expect(text.match(/buttonVariants\(\{ size, variant \}\)/g)).toHaveLength(4)
    expect(text).not.toMatch(/@\/components\/ui\/(checkbox|radio-group|field|input|progress|kbd)"/)
    expect(QUESTIONNAIRE_SOURCES).toEqual([BUTTON_SOURCE, INPUT_SOURCE])
  })
})

describe("code parity", () => {
  it("compares both shortcut sets, single and multiple selection and every combination of checked, invalid, disabled, focused and hovered; every compared value matches", async () => {
    const r = questionnaireCodeReport(loadCodeInputs(root, "questionnaire"), await loadQuestionnaireCode(repo)) as Obj
    expect([r.coverage.assignments, r.coverage.comparisons]).toEqual([512, 27776])
    // rounded-full is an infinite radius, which the evaluator reports as unverified.
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({ "part.indicator radius unverified": 256, "part.indicator-dot radius unverified": 128 })
    expect((r.representative as Obj).values.map((v: Obj) => v.status)).toEqual(Array(28).fill("same"))
  }, 120_000)

  it("leaves exactly the title spacing and the selection colors unsupported; the primitive's group data-checked rules are read (DSC-156 option A)", async () => {
    const code = await loadQuestionnaireCode(repo)
    const kinds = code.unsupportedSelectors.map((s) => (s.includes(":not(:has(") ? "title spacing" : s.includes("group-data-checked") ? "group data-checked" : s.includes("::selection") ? "selection" : s))
    expect(kinds.sort()).toEqual(["selection", "selection", "selection", "selection", "title spacing"])
  })

  it("reads the choice's precedence as CSS orders it: hover over checked in light mode, the dark background over hover, invalid over checked and focus over both", async () => {
    const code = await loadQuestionnaireCode(repo)
    const m = (s: Partial<QuestionnaireShape>, state: Partial<CodeState> = {}) => code.elements(questionnaireTree(code, { ...BASE, ...s }), { ...LIGHT, ...state } as CodeState)
    expect(value(m({ checked: true }, { hover: true }), "part.choice|background-color")).toBe(value(m({}, { hover: true }), "part.choice|background-color"))
    expect(value(m({}, { hover: true, dark: true }), "part.choice|background-color")).toBe(value(m({}, { dark: true }), "part.choice|background-color"))
    expect(value(m({ checked: true, invalid: true }), "part.choice|border-color")).toBe(value(m({ invalid: true }), "part.choice|border-color"))
    expect(value(m({ checked: true, invalid: true, focus: true }), "part.choice|border-color")).toBe(value(m({ focus: true }), "part.choice|border-color"))
    // The indicator is round for radios and 4 px for checkboxes (group-data-[type=radio]/questionnaire-choice:).
    expect((m({ multiple: true }).get("part.indicator|radius")?.value as { px?: number } | undefined)?.px).toBe(4)
    expect(value(m({}), "part.indicator|radius")).not.toBe(value(m({ multiple: true }), "part.indicator|radius"))
  })

  it("holds every optional part present: removing one changes no compared value of another part (exhaustive independence test)", async () => {
    const code = await loadQuestionnaireCode(repo)
    const compared = new Set(QUESTIONNAIRE_PROPERTIES.map(([p, q]) => `${p}|${q}`))
    // Beyond the compared values, only the indicator's and shortcut key's vertical offset follows a choice description (translations are not compared).
    const OFFSETS = ["part.indicator|translate-y", "part.shortcut|translate-y"]
    const diff = (a: Map<string, unknown>, b: Map<string, unknown>, removed: string[]) => [...a.keys()].filter((k) => !removed.some((r) => k.startsWith(`${r}|`)) && JSON.stringify(a.get(k)) !== JSON.stringify(b.get(k)))
    let checked = 0
    for (const shortcuts of ["letters", "numbers"])
      for (let mask = 0; mask < 32; mask++)
        for (const dark of [false, true])
          for (const dir of ["ltr", "rtl"])
            for (const hover of [false, true]) {
              const shape: QuestionnaireShape = { ...BASE, shortcuts, multiple: !!(mask & 1), checked: !!(mask & 2), invalid: !!(mask & 4), disabled: !!(mask & 8), focus: !!(mask & 16) }
              const s = { dark, dir, hover } as CodeState
              const full = code.elements(questionnaireTree(code, shape), s)
              for (const { id } of QUESTIONNAIRE_FIXED_PARTS.filter((p) => !QUESTIONNAIRE_CHOICE_STRUCTURE.includes(p.id))) {
                const removed = [id, ...(QUESTIONNAIRE_DESCENDANTS[id] ?? [])]
                const changed = diff(full, code.elements(questionnaireTree(code, { ...shape, absent: new Set([id]) }), s), removed)
                expect(changed.filter((k) => compared.has(k)), `${id} ${JSON.stringify(shape)}`).toEqual([])
                expect(changed, `${id} ${JSON.stringify(shape)}`).toEqual(id === "part.choice-description" ? OFFSETS : [])
                checked++
              }
            }
    expect(checked).toBe(512 * 14)
  }, 300_000)
})

describe("choice structure", () => {
  it("renders the native input, indicator, dot, check and label inside every QuestionnaireChoice (held present with the choice, not tested for independence)", () => {
    const text = file("components/ui/questionnaire.tsx")
    const choice = text.slice(text.indexOf("function QuestionnaireChoice("), text.indexOf("function QuestionnaireChoiceDescription("))
    for (const slot of ["choice-input", "choice-indicator", "choice-indicator-dot", "choice-indicator-check", "choice-label"]) expect(choice).toContain(`data-slot="questionnaire-${slot}"`)
    expect(QUESTIONNAIRE_CHOICE_STRUCTURE).toEqual(["part.choice-input", "part.indicator", "part.indicator-dot", "part.indicator-check", "part.choice-label"])
  })
})

describe("Figma", () => {
  const entries = () => (json("bindings/figma/shadgentic-library.json").components as Obj[]).filter((c) => c.use.contract === "sg.component.questionnaire")

  it("binds all fifteen Questionnaire sets, the choice's Type and State options to independent canonical states; no deviation", () => {
    expect(entries().map((c) => c.set.name)).toEqual(["Questionnaire", "QuestionnaireProgress", "QuestionnaireItem", "QuestionnaireTitle", "QuestionnaireDescription", "QuestionnaireChoices", "QuestionnaireChoice", "QuestionnaireChoiceDescription", "QuestionnaireInput", "QuestionnaireError", "QuestionnaireActions", "QuestionnairePrevious", "QuestionnaireSkip", "QuestionnaireNext", "QuestionnaireSubmit"])
    expect(entries().filter((c) => c.platformOnly || c.deviations)).toEqual([])
    const choice = entries().find((c) => c.set.name === "QuestionnaireChoice")!
    const state = (choice.properties as Obj[]).find((p) => p.figma.name === "State")!
    expect([state.transform.name, state.target.states]).toEqual(["state-as-variant", ["state.hover", "state.focus-visible", "state.checked", "state.disabled", "state.invalid"]])
  })

  it("reports capture completeness, decoding and comparison coverage separately, and no value difference (DSC-151 to DSC-155 resolved)", () => {
    const r = questionnaireFigmaReport(loadComponentInputs(root, "questionnaire")) as Obj
    expect((r.observationScope.sets as Obj[]).every((x) => x.completeness.cartesian && x.completeness.unresolvedVariables === 0)).toBe(true)
    expect((r.observationScope.sets as Obj[]).reduce((n, x) => n + x.completeness.variants, 0)).toBe(54)
    expect([r.observationScope.coverage.observations, r.observationScope.coverage.complete, r.observationScope.coverage.comparisons, r.observationScope.coverage.unverifiedComparisons]).toEqual([324, true, 4284, 0])
    expect(r.anatomy.problems).toEqual([])
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({
      "part.choice border-color approximation": 32,
      "part.indicator-dot radius unsupported": 16,
    })
  })
})
