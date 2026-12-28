// Typography foundation recipes (Step 6h-3, docs/specs/typography-vocabulary.md §14): derived from
// the committed Figma text-style capture through the Figma library binding, internal only.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Ajv2020 } from "ajv/dist/2020.js"
import { beforeAll, describe, expect, it } from "vitest"
import { generateDocs, typographyRecipes, type TextStyleCapture, type TokenEntry } from "../src/index.ts"
import { root, specification } from "./support.ts"

type Ok = Extract<ReturnType<typeof generateDocs>, { ok: true }>
const capture = JSON.parse(readFileSync(join(root, "../specification/evidence/figma/text-styles.snapshot.json"), "utf8")) as TextStyleCapture
const ok = (r: ReturnType<typeof generateDocs>) => {
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r
}
let internal: Ok
let pub: Ok
beforeAll(() => {
  internal = ok(generateDocs(specification(), { audience: "internal", typography: capture }))
  pub = ok(generateDocs(specification(), { audience: "public", typography: capture }))
}, 120_000)
const recipe = (style: string) => internal.dataset.typography!.recipes.find((r) => r.style === style)!
const value = (style: string, property: string) => recipe(style).values.find((v) => v.property === property)!

describe("Typography recipes", () => {
  it("cover every captured text style, in capture order, with all five properties", () => {
    const recipes = internal.dataset.typography!.recipes
    expect(recipes.map((r) => r.style)).toEqual(capture.styles.map((s) => s.name))
    expect(recipes).toHaveLength(19)
    expect(new Set(recipes.map((r) => r.group))).toEqual(new Set(["Text", "Heading", "Typography"]))
    for (const r of recipes) expect(r.values.map((v) => v.property)).toEqual(["font-family", "font-size", "line-height", "font-weight", "letter-spacing"])
  })

  it("map every bound Figma variable to its token through the library binding, with the token's resolved value", () => {
    expect(value("Heading/h1", "font-weight")).toMatchObject({ status: "bound", token: "sg.token.heading.font.weight.display", value: { type: "fontWeight", fontWeight: 800 } })
    expect(value("Text/xs", "font-size")).toMatchObject({ status: "bound", token: "sg.token.base.font-size.xs", value: { type: "dimension", unit: "px", value: 12 } })
    const tokens = new Map(internal.dataset.tokens.map((t) => [t.id, t]))
    for (const r of internal.dataset.typography!.recipes) for (const v of r.values.filter((x) => x.token)) expect(v.value).toEqual(tokens.get(v.token!)!.resolved!.light)
  })

  it("match unbound values only to a single semantic token: heading tracking and the inline-code family", () => {
    for (const h of ["h1", "h2", "h3", "h4"]) expect(value(`Heading/${h}`, "letter-spacing")).toMatchObject({ status: "matched", token: "sg.token.heading.letter-spacing.tight", figma: "-2.5%" })
    expect(value("Typography/inline-code", "font-family")).toMatchObject({ status: "matched", token: "sg.token.font.mono" })
    expect(value("Text/sm", "letter-spacing")).toEqual({ property: "letter-spacing", status: "default", value: "normal", figma: "0%" })
  })

  it("state the representation limits of §14: Small's unbound line height and Blockquote's italic", () => {
    expect(value("Typography/small", "line-height")).toMatchObject({ status: "unrepresented", figma: "100%" })
    expect(recipe("Typography/blockquote").limitations).toContain("Italic: the style vocabulary has no font-style property.")
    expect(internal.dataset.typography!.notes.join(" ")).toContain("never implies a heading level")
  })

  it("are internal only, schema-valid, and change the internal cache key", () => {
    expect(pub.dataset.typography).toBeUndefined()
    expect(pub.files["dataset.json"]).not.toContain("Typography/")
    const ajv = new Ajv2020({ strict: true, allErrors: true })
    const schema = JSON.parse(readFileSync(join(root, "schemas/docs-dataset.schema.json"), "utf8"))
    ajv.addSchema(JSON.parse(readFileSync(join(root, "schemas/mapping-index.schema.json"), "utf8")))
    expect(ajv.validate(schema, internal.dataset), JSON.stringify(ajv.errors)).toBe(true)
    const without = ok(generateDocs(specification(), { audience: "internal" }))
    expect(without.dataset.typography).toBeUndefined()
    expect(without.manifest.cacheKey).not.toBe(internal.manifest.cacheKey)
  })
})

describe("Typography recipes fail closed", () => {
  const token = (id: string, type: string, light: unknown, tier = "semantic") => ({ id, type, tier, resolved: { light, dark: light } }) as unknown as TokenEntry
  const style = (over: object = {}) => ({ name: "Text/x", fontFamily: "A", fontStyle: "Regular", fontSize: 1, lineHeight: { unit: "PIXELS", value: 1 }, letterSpacing: { unit: "PERCENT", value: 0 }, boundVariables: {}, ...over })
  const cap = (...styles: object[]) => ({ capture: "figma.text-styles", captureVersion: "1", styles }) as TextStyleCapture

  it("reject a foreign capture and a bound variable the library binding does not map", () => {
    expect(typographyRecipes({ ...cap(), captureVersion: "2" } as never, {}, [])).toEqual({ ok: false, errors: ["Text-style capture is not a figma.text-styles version 1 capture."] })
    const r = typographyRecipes(cap(style({ boundVariables: { fontSize: { collection: "Primitives", name: "font-size/zz" } } })), { variables: [] }, [])
    expect(r).toEqual({ ok: false, errors: ["Text/x: bound variable Primitives::font-size/zz has no token in the Figma library binding."] })
  })

  it("never guess between two semantic tokens with the same value", () => {
    const em = { type: "dimension", unit: "em", value: -0.01 }
    const r = typographyRecipes(cap(style({ letterSpacing: { unit: "PERCENT", value: -1 } })), {}, [token("sg.token.a", "dimension", em), token("sg.token.b", "dimension", em)])
    expect(r.ok && r.foundation.recipes[0]!.values[4]).toMatchObject({ status: "unrepresented", figma: "-1%" })
  })
})
