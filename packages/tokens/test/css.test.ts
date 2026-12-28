import { describe, expect, it } from "vitest"
import { compareValues } from "../src/compare.ts"
import { customProperties, parseCssValue } from "../src/css.ts"

describe("css reader", () => {
  const css = ":root {\n  --radius: 0.625rem;\n  --a: oklch(0.5 0.1 20 / 10%);\n}\n.dark {\n  --a: oklch(50% 0 none);\n}\n@theme inline {\n  --radius-sm: calc(var(--radius) * 0.6);\n}\n"

  it("reads custom properties per block", () => {
    expect([...customProperties(css, ":root")]).toEqual([["--radius", "0.625rem"], ["--a", "oklch(0.5 0.1 20 / 10%)"]])
    expect(customProperties(css, ".missing").size).toBe(0)
  })

  it("parses oklch, percentages, missing hue, rem and calc", () => {
    expect(parseCssValue("oklch(0.5 0.1 20 / 10%)")).toEqual({ ok: true, value: { type: "color", color: { space: "oklch", components: [0.5, 0.1, 20], alpha: 0.1 } } })
    const none = parseCssValue("oklch(50% 0 none)")
    expect(none.ok && none.value.type === "color" && Number.isNaN(none.value.color.components[2])).toBe(true)
    const vars = customProperties(css, ":root")
    const calc = parseCssValue("calc(var(--radius) * 0.6)", vars)
    expect(calc.ok && calc.value.type === "dimension" && calc.value.dimension.value).toBeCloseTo(0.375, 12)
  })

  it("reads a bare number, which compares with a font weight", () => {
    const weight = parseCssValue("500")
    expect(weight).toEqual({ ok: true, value: { type: "number", number: 500 } })
    expect(weight.ok && compareValues({ type: "fontWeight", fontWeight: 500 }, weight.value).status).toBe("match")
    expect(weight.ok && compareValues({ type: "fontWeight", fontWeight: 600 }, weight.value).status).toBe("mismatch")
  })

  it("reads a percentage as a number on the 0-100 scale (opacity 50 is 50%)", () => {
    expect(parseCssValue("50%")).toEqual({ ok: true, value: { type: "number", number: 50 } })
    expect(parseCssValue("2.5%")).toEqual({ ok: true, value: { type: "number", number: 2.5 } })
  })

  it("never guesses unsupported values", () => {
    expect(parseCssValue("color-mix(in oklab, red, blue)")).toEqual({ ok: false, raw: "color-mix(in oklab, red, blue)" })
    expect(parseCssValue("calc(var(--unknown) * 2)")).toEqual({ ok: false, raw: "calc(var(--unknown) * 2)" })
  })
})
