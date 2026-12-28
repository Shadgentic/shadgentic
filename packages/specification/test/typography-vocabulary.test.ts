// Style vocabulary 0.10.0 (Step 6h-3; docs/specs/typography-vocabulary.md, approved in the #109 review):
// font-family and letter-spacing, and the two semantic tokens. No schema or evaluator change (phase 1).

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { styleVocabulary } from "@shadgentic/contracts"
import { buildModel, createResolver } from "@shadgentic/tokens"
import { describe, expect, it } from "vitest"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const dirJson = (d: string): Obj[] => readdirSync(join(root, d)).filter((f) => f.endsWith(".json")).map((f) => json(`${d}/${f}`))

describe("style vocabulary 0.11.0", () => {
  it("adds exactly font-family and letter-spacing, with their value types and keywords, to the 0.9.0 properties", () => {
    expect(styleVocabulary.version).toBe("0.11.0")
    expect(styleVocabulary.properties["font-family"]).toEqual({ valueType: "fontFamily", keywords: ["inherit"] })
    expect(styleVocabulary.properties["letter-spacing"]).toEqual({ valueType: "dimension", keywords: ["normal", "inherit"] })
    expect(Object.keys(styleVocabulary.properties)).toHaveLength(30)
  })

  it("0.11.0 lets line-height take a number token, the unitless ratio of the font size (leading-snug)", () => {
    expect(styleVocabulary.properties["line-height"]).toEqual({ valueType: "dimension", unitless: true, keywords: ["inherit"] })
    expect(Object.entries(styleVocabulary.properties).filter(([, d]) => (d as { unitless?: boolean }).unitless).map(([p]) => p)).toEqual(["line-height"])
  })
})

describe("the two semantic tokens (§6)", () => {
  const model = buildModel(dirJson("contracts/configurations") as any, dirJson("contracts/tokens") as any)
  const resolver = createResolver(model, new Map())

  it("resolve to their approved literals: an ordered stack with generic fallbacks, and a signed em tracking", () => {
    expect(resolver.resolve("sg.token.font.mono")).toMatchObject({ status: "resolved", value: { type: "fontFamily", fontFamily: ["Geist Mono", "ui-monospace", "monospace"] } })
    expect(resolver.resolve("sg.token.heading.letter-spacing.tight")).toMatchObject({ status: "resolved", value: { type: "dimension", dimension: { value: -0.025, unit: "em" } } })
  })

  it("are semantic, unaxed and the only additions to their token sets", () => {
    const font = json("contracts/tokens/font.json").tokens as Obj[]
    const heading = json("contracts/tokens/heading.json").tokens as Obj[]
    expect(font.map((t) => t.id)).toEqual(["sg.token.font.sans", "sg.token.font.mono", "sg.token.font.weight.bold", "sg.token.font.weight.extrabold", "sg.token.font.weight.medium", "sg.token.font.weight.normal", "sg.token.font.weight.semibold"])
    expect(heading.map((t) => t.id)).toEqual(["sg.token.heading.font.heading", "sg.token.heading.letter-spacing.tight", "sg.token.heading.font.weight.display", "sg.token.heading.font.weight.heading"])
    for (const t of [...font, ...heading].filter((x) => x.id === "sg.token.font.mono" || x.id === "sg.token.heading.letter-spacing.tight")) expect([t.tier, t.axes]).toEqual(["semantic", undefined])
  })

  it("are declared not represented in the Figma library binding, with the §8 limitation, and change no existing binding", () => {
    const b = json("bindings/figma/shadgentic-library.json") as Obj
    expect((b.notRepresented as Obj[]).map((n) => [n.ref, n.reason])).toEqual([
      ["sg.token.font.mono", "not-applicable"],
      ["sg.token.heading.letter-spacing.tight", "not-applicable"],
    ])
    expect(b.notRepresented[1].note).toContain("em value cannot be a variable")
  })

  it("are bound by no contract yet: phase 1 changes no evidence", () => {
    const docs = [...dirJson("contracts/components"), ...dirJson("contracts/patterns"), ...dirJson("contracts/patterns/ai")]
    const bound = docs.flatMap((d) => ((d.tokenBindings ?? []) as Obj[]).map((x) => x.property))
    expect(bound.filter((p) => p === "font-family" || p === "letter-spacing")).toEqual([])
  })
})
