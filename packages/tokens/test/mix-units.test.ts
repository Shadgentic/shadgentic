import { describe, expect, it } from "vitest"
import { convert, type Color } from "../src/color.ts"
import { mix } from "../src/evaluate.ts"
import { convertDimension } from "../src/units.ts"

const srgb = (r: number, g: number, b: number, alpha = 1): Color => ({ space: "srgb", components: [r, g, b], alpha })
const close = (a: readonly number[], b: readonly number[], eps = 1e-9) => a.forEach((v, i) => expect(Math.abs(v - b[i]!)).toBeLessThan(eps))
const TRANSPARENT = srgb(0, 0, 0, 0)

describe("color-mix (CSS Color 5)", () => {
  it("mixes in sRGB: red 50% with blue", () => {
    const c = mix("srgb", srgb(1, 0, 0), srgb(0, 0, 1), 0.5)
    close(c.components, [0.5, 0, 0.5])
    expect(c.alpha).toBe(1)
  })

  it("premultiplies alpha: red with transparent keeps red at half alpha", () => {
    const c = mix("srgb", srgb(1, 0, 0), TRANSPARENT, 0.5)
    close(c.components, [1, 0, 0])
    expect(c.alpha).toBe(0.5)
  })

  it("mixes in OKLab: white and black give L = 0.5", () => {
    const c = mix("oklab", srgb(1, 1, 1), srgb(0, 0, 0), 0.5)
    expect(c.components[0]).toBeCloseTo(0.5, 9)
  })

  it("interpolates OKLCH hue along the shorter arc", () => {
    const c = mix("oklch", { space: "oklch", components: [0.5, 0.1, 350], alpha: 1 }, { space: "oklch", components: [0.5, 0.1, 10], alpha: 1 }, 0.5)
    expect(c.components[2]).toBeCloseTo(0, 9)
  })

  it("takes a missing hue from the other color", () => {
    const blue = convert(srgb(0, 0, 1), "oklch")
    const c = mix("oklch", srgb(1, 1, 1), blue, 0.5)
    expect(c.components[2]).toBeCloseTo(blue.components[2], 9)
  })

  it("weights the first color by p", () => {
    const c = mix("srgb", srgb(1, 0, 0), srgb(0, 0, 1), 0.8)
    close(c.components, [0.8, 0, 0.2])
  })

  it("reports a fully transparent result as zeros", () => {
    const c = mix("oklab", TRANSPARENT, TRANSPARENT, 0.5)
    expect(c).toEqual({ space: "oklab", components: [0, 0, 0], alpha: 0 })
  })
})

describe("dimensions", () => {
  it("converts px and rem with the default 16 px root", () => {
    expect(convertDimension({ value: 1, unit: "rem" }, "px")).toEqual({ ok: true, value: { value: 16, unit: "px" } })
  })

  it("uses an explicit root font size", () => {
    expect(convertDimension({ value: 20, unit: "px" }, "rem", { rootFontSizePx: 10 })).toEqual({ ok: true, value: { value: 2, unit: "rem" } })
  })

  it("needs an explicit basis for em and %", () => {
    expect(convertDimension({ value: 1, unit: "em" }, "px")).toEqual({ ok: false, reason: "missing-context", unit: "em" })
    expect(convertDimension({ value: 50, unit: "%" }, "px", { rootFontSizePx: 16, percentBasisPx: 200 })).toEqual({ ok: true, value: { value: 100, unit: "px" } })
    expect(convertDimension({ value: 2, unit: "em" }, "rem", { rootFontSizePx: 16, emBasisPx: 8 })).toEqual({ ok: true, value: { value: 1, unit: "rem" } })
  })

  it("never needs context for same-unit conversion", () => {
    expect(convertDimension({ value: 3, unit: "em" }, "em").ok).toBe(true)
  })
})
