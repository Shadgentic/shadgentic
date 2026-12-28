import { describe, expect, it } from "vitest"
import { clampToSrgb, convert, deltaEOK, gamutMapToSrgb, inSrgbGamut, xyzToOklab, type Color } from "../src/color.ts"

const srgb = (r: number, g: number, b: number, alpha = 1): Color => ({ space: "srgb", components: [r, g, b], alpha })
const oklch = (l: number, c: number, h: number, alpha = 1): Color => ({ space: "oklch", components: [l, c, h], alpha })

describe("reference vectors (independent sources)", () => {
  // Björn Ottosson, "A perceptual color space for image processing" (2020): XYZ (D65) to
  // OKLab test pairs, published to three decimals.
  it.each([
    [[0.95, 1.0, 1.089], [1.0, 0.0, 0.0]],
    [[1, 0, 0], [0.45, 1.236, -0.019]],
    [[0, 1, 0], [0.922, -0.671, 0.263]],
    [[0, 0, 1], [0.153, -1.415, -0.449]],
  ] as const)("XYZ %j -> OKLab %j", (xyz, expected) => {
    const lab = xyzToOklab(xyz)
    lab.forEach((v, i) => expect(Math.abs(v - expected[i]!)).toBeLessThan(5e-4))
  })

  // Widely published OKLCH values of the sRGB primaries and secondaries (CSS Color 4 OKLab),
  // to four decimals for L and C and two for hue.
  it.each([
    ["red", srgb(1, 0, 0), [0.628, 0.2577, 29.23]],
    ["lime", srgb(0, 1, 0), [0.8664, 0.2948, 142.5]],
    ["blue", srgb(0, 0, 1), [0.452, 0.3132, 264.05]],
    ["yellow", srgb(1, 1, 0), [0.968, 0.211, 109.77]],
    ["cyan", srgb(0, 1, 1), [0.9054, 0.1546, 194.77]],
    ["magenta", srgb(1, 0, 1), [0.7017, 0.3225, 328.36]],
  ] as const)("%s -> OKLCH %j", (_, color, [l, c, h]) => {
    const [L, C, H] = convert(color, "oklch").components
    expect(Math.abs(L - l)).toBeLessThan(5e-4)
    expect(Math.abs(C - c)).toBeLessThan(5e-4)
    expect(Math.abs(H - h)).toBeLessThan(0.01)
  })

  it("maps white and black to L = 1 and L = 0 with a missing hue", () => {
    const white = convert(srgb(1, 1, 1), "oklch").components
    const black = convert(srgb(0, 0, 0), "oklch").components
    expect(Math.abs(white[0] - 1)).toBeLessThan(1e-12)
    expect(white[1]).toBeLessThan(1e-6)
    expect(Number.isNaN(white[2])).toBe(true)
    expect(black[0]).toBe(0)
    expect(Number.isNaN(black[2])).toBe(true)
  })
})

describe("round trips", () => {
  const grid: Color[] = []
  for (let r = 0; r <= 10; r++) for (let g = 0; g <= 10; g++) for (let b = 0; b <= 10; b++) grid.push(srgb(r / 10, g / 10, b / 10))

  it.each(["oklab", "oklch", "srgb-linear"] as const)("sRGB -> %s -> sRGB within 1e-9 over 1,331 colors", (space) => {
    let worst = 0
    for (const c of grid) {
      const back = convert(convert(c, space), "srgb")
      worst = Math.max(worst, ...back.components.map((v, i) => Math.abs(v - c.components[i]!)))
    }
    expect(worst).toBeLessThan(1e-9)
  })

  it("is deterministic", () => {
    const a = grid.map((c) => convert(c, "oklch").components.join())
    const b = grid.map((c) => convert(c, "oklch").components.join())
    expect(a).toEqual(b)
  })

  it("preserves out-of-range values through sign-preserving transfer functions", () => {
    const wide = oklch(0.7, 0.4, 30)
    const back = convert(convert(wide, "srgb"), "oklch").components
    expect(Math.abs(back[0] - 0.7)).toBeLessThan(1e-9)
    expect(Math.abs(back[1] - 0.4)).toBeLessThan(1e-9)
    expect(Math.abs(back[2] - 30)).toBeLessThan(1e-7)
  })
})

describe("clamping versus gamut mapping", () => {
  const outside = oklch(0.7, 0.4, 30)

  it("detects out-of-gamut colors", () => {
    expect(inSrgbGamut(outside)).toBe(false)
    expect(inSrgbGamut(srgb(0.2, 0.4, 0.6))).toBe(true)
  })

  it("clamps channels and records it", () => {
    const { color, clamped } = clampToSrgb(outside)
    expect(clamped).toBe(true)
    expect(color.components.every((v) => v >= 0 && v <= 1)).toBe(true)
    expect(clampToSrgb(srgb(0.2, 0.4, 0.6)).clamped).toBe(false)
  })

  it("maps perceptually: in gamut, lightness and hue kept, distinct from clamping", () => {
    const { color, mapped } = gamutMapToSrgb(outside)
    expect(mapped).toBe(true)
    expect(color.components.every((v) => v >= 0 && v <= 1)).toBe(true)
    const [l, , h] = convert(color, "oklch").components
    expect(Math.abs(l - 0.7)).toBeLessThan(0.02)
    expect(Math.abs(h - 30)).toBeLessThan(2)
    const clampedHue = convert(clampToSrgb(outside).color, "oklch").components[2]
    expect(Math.abs(clampedHue - 30)).toBeGreaterThan(Math.abs(h - 30))
  })

  it("leaves in-gamut colors unchanged", () => {
    const c = srgb(0.2, 0.4, 0.6)
    const { color, mapped } = gamutMapToSrgb(c)
    expect(mapped).toBe(false)
    color.components.forEach((v, i) => expect(Math.abs(v - c.components[i]!)).toBeLessThan(1e-9))
  })

  it("measures deltaEOK", () => {
    expect(deltaEOK(srgb(1, 1, 1), srgb(0, 0, 0))).toBeCloseTo(1, 9)
  })
})

describe("cross-implementation check", () => {
  // Björn Ottosson's original sRGB-to-OKLab matrices (derived independently of the CSS Color 4
  // XYZ path). Agreement bounds the difference between the two published derivations.
  const M1 = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]]
  const M2 = [[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]]
  const mul = (m: number[][], v: number[]) => m.map((r) => r[0]! * v[0]! + r[1]! * v[1]! + r[2]! * v[2]!)
  const decode = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)

  it("agrees with Ottosson's original matrices within 1e-7 over the sRGB grid", () => {
    let worst = 0
    for (let r = 0; r <= 10; r++)
      for (let g = 0; g <= 10; g++)
        for (let b = 0; b <= 10; b++) {
          const rgb = [r / 10, g / 10, b / 10]
          const reference = mul(M2, mul(M1, rgb.map(decode)).map(Math.cbrt))
          const ours = convert(srgb(rgb[0]!, rgb[1]!, rgb[2]!), "oklab").components
          worst = Math.max(worst, ...reference.map((v, i) => Math.abs(v - ours[i]!)))
        }
    expect(worst).toBeLessThan(1e-7)
  })
})
