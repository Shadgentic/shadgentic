// New tokens: a new step of a scale made in Figma (line-height/5xl beside line-height/4xl) becomes a
// change that adds its token; approving it writes the token, both bindings, the stylesheet's variable
// and class, and the recorded Figma state, after which the file is in sync and nothing is detected.

import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { snapshotHash, withAgreedValues, type Snapshot } from "@shadgentic/tokens"
import { describe, expect, it } from "vitest"
import { changeFiles, connectedTokens, detectFigmaChanges, governedStylesheet, parseProposal, proposeFromCode, readSpecification, tokenSetsOf, verifyCss, verifyTheme, type Specification } from "../src/index.ts"

type Obj = Record<string, any>
const repo = fileURLToPath(new URL("../../..", import.meta.url))
const spec = readSpecification(join(repo, "packages/specification"))
const css = governedStylesheet(spec.codeBinding, spec.documents).css
const COMMIT = "0".repeat(40)
const LAYOUT = { specification: "design-system", stylesheet: "styles/shadgentic.css" }
const ID = "sg.token.base.line-height.5xl"

/** The main library with a variable the designer added. */
function withVariable(collection: string, name: string, value: Obj, resolvedType = "FLOAT"): Snapshot {
  const s = JSON.parse(JSON.stringify(spec.baselineSnapshot)) as Snapshot
  s.variables.push({ collection, name, resolvedType, inferredType: "dimension", description: "text-5xl default lh 2.75rem", codeSyntax: { WEB: "var(--leading-5xl)" }, values: { Value: value }, hiddenFromPublishing: true, private: { variableId: "VariableID:99:1", key: "new-key" } } as never)
  return s
}
const detect = (snapshot: Snapshot, s: Specification = spec) =>
  detectFigmaChanges({ snapshot, baseline: s.baselineSnapshot, binding: s.figmaBinding, connected: connectedTokens(s.documents), tokenSets: tokenSetsOf(s.documents), commit: COMMIT, file: "canonical" })

/** The specification once `files` are merged. */
function merged(files: { path: string; content: string }[]): Specification {
  const of = (p: string) => files.find((f) => f.path === `${LAYOUT.specification}/${p}`)?.content
  const documents = spec.documents.map((d) => ({ path: d.path, content: of(d.path) ?? d.content }))
  const json = (p: string) => JSON.parse(documents.find((d) => d.path === p)!.content)
  const agreedValues = JSON.parse(of("evidence/figma/agreed-values.json")!)
  return { ...spec, documents, figmaBinding: json("bindings/figma/shadgentic-library.json"), codeBinding: json("bindings/code/website.json"), agreedValues, baselineSnapshot: withAgreedValues(spec.captured.snapshot, spec.captured.sha256, agreedValues) }
}

describe("a new token from Figma", () => {
  const snapshot = withVariable("Primitives", "line-height/5xl", { float: 44 })
  const proposal = detect(snapshot)

  it("is a change that adds the token, named like its scale's other steps", () => {
    expect(proposal.changes).toEqual([{ token: ID, tokenSet: "contracts/tokens/primitives.json", before: null, after: { literal: { dimension: { value: 44, unit: "px" } } }, figma: { collection: "Primitives", name: "line-height/5xl", mode: "Value" } }])
    expect(proposal.surfaced.filter((s) => s.figma?.name === "line-height/5xl")).toEqual([])
    expect(parseProposal(JSON.parse(JSON.stringify(proposal))).ok).toBe(true)
  })

  it("approved: the token, its Figma and CSS variables, its class and the recorded Figma state; then the file is in sync", async () => {
    const r = changeFiles(spec, css, LAYOUT, proposal)
    if (!r.ok) throw new Error(r.problems.join("\n"))
    // The request shows the steps around it by size, and where it lands.
    const [c] = r.review.changes
    expect({ ...c!.scale, steps: c!.scale!.steps.map((x) => [x.token.split(".").at(-1), x.value]) }).toEqual({
      steps: [
        ["3xl", { type: "dimension", value: 36, unit: "px" }],
        ["4xl", { type: "dimension", value: 40, unit: "px" }],
        ["5xl", { type: "dimension", value: 44, unit: "px" }],
      ],
      figma: "Primitives / line-height/5xl",
      variable: "--base-line-height-5xl",
      className: "text-5xl",
      ratio: true,
    })
    const paths = r.files.map((f) => f.path)
    expect(paths).toEqual(["design-system/bindings/code/website.json", "design-system/bindings/figma/shadgentic-library.json", "design-system/contracts/tokens/primitives.json", "styles/shadgentic.css", "design-system/evidence/figma/agreed-values.json"])
    const after = merged(r.files)
    const ids = (JSON.parse(after.documents.find((d) => d.path === "contracts/tokens/primitives.json")!.content).tokens as Obj[]).map((t) => t.id)
    // After its scale's other steps.
    const at = ids.indexOf(ID)
    expect([ids[at - 1]!.startsWith("sg.token.base.line-height."), ids[at + 1]!.startsWith("sg.token.base.line-height.")]).toEqual([true, false])
    expect((after.figmaBinding.variables as Obj[]).find((v) => v.token === ID)).toMatchObject({ collection: "Primitives", name: "line-height/5xl", transform: { name: "variable" }, verification: { status: "pending" } })
    expect((after.codeBinding.tokens as Obj[]).find((m) => m.token === ID)).toMatchObject({ transform: { name: "css-ratio", params: { name: "--base-line-height-5xl", per: "sg.token.base.font-size.5xl" } } })
    const sheet = r.files.find((f) => f.path === "styles/shadgentic.css")!.content
    expect(sheet).toContain("  --base-line-height-5xl: 0.91666667;\n")
    expect(sheet).toContain("  --text-5xl--line-height: var(--base-line-height-5xl);\n")
    expect(sheet).toBe(governedStylesheet(after.codeBinding, after.documents).css)
    const all = new Set((after.codeBinding.tokens as Obj[]).map((m) => m.token as string))
    expect([verifyCss(sheet, after.codeBinding, after.documents, all), verifyTheme(sheet, after.codeBinding, after.documents)]).toEqual([[], []])
    // The recorded state holds the variable as its scale's steps are made: the code syntax names the step.
    expect(after.agreedValues.added!.variables.filter((v) => v.name === "line-height/5xl")).toEqual([{ collection: "Primitives", name: "line-height/5xl", resolvedType: "FLOAT", inferredType: "dimension", codeSyntax: { WEB: "var(--leading-5xl)" }, values: { Value: { float: 44 } }, hiddenFromPublishing: true }])
    // The designer's file now matches the recorded state, and sending it again finds nothing.
    expect(await snapshotHash(snapshot)).toBe(await snapshotHash(after.baselineSnapshot))
    const again = detect(snapshot, after)
    expect([again.changes, again.surfaced]).toEqual([[], []])
  })

  it("refuses what isn't a new step of a scale, and says why", () => {
    const surfaced = (s: Snapshot, name: string) => detect(s).surfaced.find((x) => x.figma?.name === name)?.detail
    expect(surfaced(withVariable("Primitives", "size/huge", { float: 44 }), "size/huge")).toMatch(/^Only a new step of a scale/)
    expect(surfaced(withVariable("Primitives", "line-height/5xl", { color: { components: [1, 0, 0], alpha: 1 } }, "COLOR"), "line-height/5xl")).toMatch(/is a dimension value/)
    // A radius step follows the Radius setting: it has no class of its own.
    expect(surfaced(withVariable("Primitives", "radius/9xl", { float: 44 }), "radius/9xl")).toMatch(/^Only a new step of a scale/)
  })
})

describe("a new token from code", () => {
  const propose = (requests: Obj[]) => proposeFromCode({ tokenSets: tokenSetsOf(spec.documents), requests: requests as never, commit: COMMIT, author: "Ada", connected: connectedTokens(spec.documents) })

  it("adds a step only when asked to, with a value of its scale's type", () => {
    expect(propose([{ token: ID, value: "2.75rem" }])).toEqual({ ok: false, errors: [`${ID}: no such token (to add it as a new step of its scale: --new-token)`] })
    const p = propose([{ token: ID, value: "2.75rem", new: true }])
    if (!p.ok) throw new Error(p.errors.join("; "))
    expect(p.proposal.changes).toEqual([{ token: ID, tokenSet: "contracts/tokens/primitives.json", before: null, after: { literal: { dimension: { value: 44, unit: "px" } } } }])
    expect(propose([{ token: "sg.token.base.line-height.4xl", value: "44px", new: true }])).toEqual({ ok: false, errors: ["sg.token.base.line-height.4xl: the token exists already"] })
    expect(propose([{ token: "sg.token.base.leading.loose", value: "1.75", new: true }])).toMatchObject({ ok: true })
    expect(propose([{ token: "sg.token.base.size.huge", value: "4px", new: true }])).toMatchObject({ ok: false, errors: [expect.stringMatching(/only a new step of a scale/)] })
    expect(propose([{ token: ID, alias: "sg.token.base.line-height.4xl", new: true }])).toMatchObject({ ok: false, errors: [expect.stringMatching(/takes a value/)] })
  })

  it("approved: the same files a Figma addition writes, and the plugin is told to create the variable", () => {
    const p = propose([{ token: ID, value: "44px", new: true }])
    if (!p.ok) throw new Error(p.errors.join("; "))
    const r = changeFiles(spec, css, LAYOUT, p.proposal)
    if (!r.ok) throw new Error(r.problems.join("\n"))
    const after = merged(r.files)
    expect(after.agreedValues.added!.variables.filter((v) => v.name === "line-height/5xl").map((v) => [v.name, v.values])).toEqual([["line-height/5xl", { Value: { float: 44 } }]])
    // Until the plugin creates it, the main library lacks it.
    expect(detect(spec.baselineSnapshot, after).surfaced.map((s) => [s.kind, s.figma?.name])).toEqual([["missing-variable", "line-height/5xl"]])
  })
})
