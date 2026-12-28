// Company repositories (M6): the template, init, check, and a Studio-style change applied in one.

import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { agreedAfter, applyProposal, figmaUpdates, proposeFromCode, readSpecification, reviewProposal, tokenSetsOf, writeGovernedCss } from "@shadgentic/sync"
import { beforeAll, describe, expect, it } from "vitest"
import { check, CONFIG_FILE, fix, DEFAULT_CONFIG, init, makeTemplate, parseConfig } from "../src/index.ts"

type Obj = Record<string, any>
const reference = new URL("../../specification", import.meta.url).pathname
let template: string
const fresh = () => {
  const target = join(mkdtempSync(join(tmpdir(), "sg-company-")), "acme")
  init({ template, target, name: "acme-design-system", cliVersion: "0.1.0" })
  return target
}

beforeAll(() => {
  template = mkdtempSync(join(tmpdir(), "sg-template-"))
  makeTemplate(reference, template)
})

describe("template", () => {
  it("carries no identifier of Shadgentic's own Figma library, and pins the agreed values to its own capture", () => {
    const binding = readFileSync(join(template, "bindings/figma/shadgentic-library.json"), "utf8")
    const snapshot = readFileSync(join(template, "evidence/figma/variables.snapshot.json"), "utf8")
    expect(binding).not.toMatch(/"(fileKey|key)":/)
    expect(snapshot).not.toMatch(/"(fileKey|key)":/)
    const ours = JSON.parse(readFileSync(join(reference, "bindings/figma/shadgentic-library.json"), "utf8")) as Obj
    expect(binding).not.toContain(ours.library.private.fileKey)
    expect(() => readSpecification(template)).not.toThrow()
  })
})

describe("init and check", { timeout: 60_000 }, () => {
  it("creates a repository that checks clean, and refuses to write over its own files", () => {
    const repo = fresh()
    expect(JSON.parse(readFileSync(join(repo, CONFIG_FILE), "utf8"))).toEqual(DEFAULT_CONFIG)
    expect(check(repo)).toEqual({ ok: true, sections: [{ name: "Contracts", problems: [] }, { name: "Stylesheet", problems: [] }], warnings: [] })
    expect(() => init({ template, target: repo, name: "x", cliVersion: "0.1.0" })).toThrow(/already has design-system, styles\/shadgentic.css, shadgentic.config.json/)
  })

  it("installs and runs the public shadgentic package: no private registry, no token", () => {
    const repo = fresh()
    expect(existsSync(join(repo, ".npmrc"))).toBe(false)
    expect(JSON.parse(readFileSync(join(repo, "package.json"), "utf8")).devDependencies).toEqual({ shadgentic: "0.1.0" })
    const workflow = readFileSync(join(repo, ".github/workflows/shadgentic.yml"), "utf8")
    expect(workflow).toContain("npx --yes shadgentic@0.1.0 check")
    expect(workflow).not.toMatch(/npm\.pkg\.github|NODE_AUTH_TOKEN|packages: read/)
  })

  it("adds Shadgentic to an existing app, keeping the app's manifest", () => {
    const app = mkdtempSync(join(tmpdir(), "sg-app-"))
    writeFileSync(join(app, "package.json"), '{"name":"my-app"}\n')
    const out = init({ template, target: app, name: "my-app", cliVersion: "0.1.0" })
    expect(out.kept).toEqual(["package.json"])
    expect(readFileSync(join(app, "package.json"), "utf8")).toBe('{"name":"my-app"}\n')
    expect(check(app).ok).toBe(true)
  })

  it("reports a stylesheet edited by hand (a value, a Tailwind line), and warns of a contract changed without its Figma record", () => {
    const repo = fresh()
    const sheet = join(repo, DEFAULT_CONFIG.stylesheet)
    writeFileSync(sheet, readFileSync(sheet, "utf8").replace(/--primary: [^;]+;/, "--primary: oklch(0.5 0.2 30);").replace(/\n\s*--spacing-4: [^;]+;/, ""))
    const spec = readSpecification(join(repo, DEFAULT_CONFIG.specification))
    const r = proposeFromCode({ tokenSets: tokenSetsOf(spec.documents), requests: [{ token: "sg.token.base.color.neutral.300", value: "oklch(0.6 0.1 30)" }], commit: "0".repeat(40), author: "test" })
    if (!r.ok) throw new Error(r.errors.join("\n"))
    const applied = applyProposal(tokenSetsOf(spec.documents), r.proposal)
    if (!applied.ok) throw new Error("apply")
    for (const f of applied.files) writeFileSync(join(repo, DEFAULT_CONFIG.specification, f.path), f.content)
    const result = check(repo)
    expect(result.ok).toBe(false)
    const problems = Object.fromEntries(result.sections.map((s) => [s.name, s.problems]))
    expect(problems["Contracts"]).toEqual([])
    expect(problems["Stylesheet"]).toEqual(expect.arrayContaining([expect.stringContaining("--primary")]))
    expect(problems["Stylesheet"]).toEqual(expect.arrayContaining([expect.stringContaining("--spacing-4: missing from @theme inline")]))
    // Figma being behind the contracts is a warning: Studio brings it along later.
    expect(result.warnings).toEqual(["Figma is behind by 1 change (Color neutral 300). Connect Studio and use Bring up to date in the plugin to bring Figma along."])
  })

  it("--fix writes the stylesheet's edits to the contracts, then checks clean with Figma behind", () => {
    const repo = fresh()
    const sheet = join(repo, DEFAULT_CONFIG.stylesheet)
    const css = readFileSync(sheet, "utf8")
    const edited = css.replace("--base-font-size-lg: 1.125rem;", "--base-font-size-lg: 1.25rem;").replace("--sg-card-radius: var(--radius-xl);", "--sg-card-radius: var(--radius-lg);")
    expect(edited).not.toBe(css)
    writeFileSync(sheet, edited)
    expect(check(repo).ok).toBe(false)
    const f = fix(repo)
    expect([f.written.sort(), f.refused, f.errors]).toEqual([["Card radius now follows radius lg", "Font size lg is now 1.25rem"], [], []])
    const after = readFileSync(sheet, "utf8")
    expect(after).toContain("--base-font-size-lg: 1.25rem;")
    expect(after).toContain("--sg-card-radius: var(--radius-lg);")
    const r = check(repo)
    expect([r.ok, r.sections.flatMap((s) => s.problems)]).toEqual([true, []])
    expect(r.warnings).toEqual([expect.stringMatching(/^Figma is behind by \d+ changes? \(.*Card radius.*\)/)])
    expect(fix(repo)).toEqual({ written: [], refused: [], errors: [] })
  })

  it("--fix refuses a value off the scale and writes nothing", () => {
    const repo = fresh()
    const sheet = join(repo, DEFAULT_CONFIG.stylesheet)
    const edited = readFileSync(sheet, "utf8").replace("--sg-button-size-sm-radius: 0.5rem;", "--sg-button-size-sm-radius: 0.75rem;")
    writeFileSync(sheet, edited)
    const contracts = readFileSync(join(repo, DEFAULT_CONFIG.specification, "contracts/tokens/sg-component.json"), "utf8")
    expect(fix(repo)).toEqual({ written: [], refused: ["--sg-button-size-sm-radius: 0.75rem: not a scale value, not proposed"], errors: [] })
    expect(readFileSync(sheet, "utf8")).toBe(edited)
    expect(readFileSync(join(repo, DEFAULT_CONFIG.specification, "contracts/tokens/sg-component.json"), "utf8")).toBe(contracts)
  })

  it("--fix writes nothing when the contracts wouldn't validate", () => {
    const repo = fresh()
    const sheet = join(repo, DEFAULT_CONFIG.stylesheet)
    // Two scale steps following each other: a cycle.
    const edited = readFileSync(sheet, "utf8").replace("--base-font-size-lg: 1.125rem;", "--base-font-size-lg: var(--base-font-size-xl);").replace("--base-font-size-xl: 1.25rem;", "--base-font-size-xl: var(--base-font-size-lg);")
    writeFileSync(sheet, edited)
    const specRoot = join(repo, DEFAULT_CONFIG.specification)
    const before = readSpecification(specRoot).documents.map((d) => d.content)
    const r = fix(repo)
    expect([r.written, r.errors.length > 0]).toEqual([[], true])
    expect(readFileSync(sheet, "utf8")).toBe(edited)
    expect(readSpecification(specRoot).documents.map((d) => d.content)).toEqual(before)
  })

  it("accepts a change applied the way Studio applies it, including one the reference repository can't take", () => {
    // radius.lg: in the reference stylesheet it is derived in @theme, so Studio refuses it there;
    // a company stylesheet declares it, so the change reaches code.
    const repo = fresh()
    const specRoot = join(repo, DEFAULT_CONFIG.specification)
    const spec = readSpecification(specRoot)
    const r = proposeFromCode({ tokenSets: tokenSetsOf(spec.documents), requests: [{ token: "sg.token.radius.lg", select: { "sg.config.axis.radius": "sg.config.radius.default" }, value: "12px" }], commit: "0".repeat(40), author: "test" })
    if (!r.ok) throw new Error(r.errors.join("\n"))
    const review = reviewProposal(spec.documents, r.proposal)
    expect(review.ok).toBe(true)
    const sheet = join(repo, DEFAULT_CONFIG.stylesheet)
    const css = writeGovernedCss(readFileSync(sheet, "utf8"), spec.codeBinding, spec.documents, review.applied!)
    expect(css.surfaced).toEqual([])
    expect(css.edits.map((e) => e.name)).toContain("--radius-lg")
    for (const d of review.applied!.filter((d) => r.proposal.changes.some((c) => c.tokenSet === d.path))) writeFileSync(join(specRoot, d.path), d.content)
    writeFileSync(sheet, css.css)
    const types = new Map(tokenSetsOf(spec.documents).flatMap((f) => (JSON.parse(f.content).tokens as Obj[]).map((t) => [t.id as string, t.type as string] as const)))
    const agreed = agreedAfter(spec.agreedValues, spec.captured, figmaUpdates(r.proposal, spec.figmaBinding, spec.baselineSnapshot.collections, types).updates)
    writeFileSync(join(specRoot, "evidence/figma/agreed-values.json"), `${JSON.stringify(agreed, null, 2)}\n`)
    expect(check(repo)).toMatchObject({ ok: true })
  })
})

describe("configuration", () => {
  it("accepts only relative paths inside the repository and known fields", () => {
    expect(parseConfig(DEFAULT_CONFIG)).toEqual({ ok: true, config: DEFAULT_CONFIG })
    for (const bad of [{ ...DEFAULT_CONFIG, specification: "../elsewhere" }, { ...DEFAULT_CONFIG, stylesheet: "/etc/passwd" }, { ...DEFAULT_CONFIG, extra: 1 }, { ...DEFAULT_CONFIG, configVersion: 2 }, null, []]) expect(parseConfig(bad).ok).toBe(false)
  })
})
