// Color math (docs/specs/token-expressions.md). Conversions use the CSS Color 4 reference
// matrices (https://www.w3.org/TR/css-color-4/#color-conversion-code) as exact literals.
// All math is IEEE 754 binary64; nothing is rounded until serialization.

export type ColorSpace = "srgb" | "srgb-linear" | "oklab" | "oklch"

export interface Color {
  space: ColorSpace
  /** srgb: gamma-encoded R, G, B. srgb-linear: linear R, G, B. oklab: L, a, b. oklch: L, C, H (degrees). */
  components: readonly [number, number, number]
  alpha: number
}

type Vec3 = readonly [number, number, number]
type Mat3 = readonly [Vec3, Vec3, Vec3]

const mul = (m: Mat3, v: Vec3): [number, number, number] => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
]

// CSS Color 4: linear sRGB <-> CIE XYZ (D65).
const LIN_SRGB_TO_XYZ: Mat3 = [
  [506752 / 1228815, 87881 / 245763, 12673 / 70218],
  [87098 / 409605, 175762 / 245763, 12673 / 175545],
  [7918 / 409605, 87881 / 737289, 1001167 / 1053270],
]
const XYZ_TO_LIN_SRGB: Mat3 = [
  [12831 / 3959, -329 / 214, -1974 / 3959],
  [-851781 / 878810, 1648619 / 878810, 36519 / 878810],
  [705 / 12673, -2585 / 12673, 705 / 667],
]
// CSS Color 4: XYZ (D65) <-> LMS <-> OKLab.
const XYZ_TO_LMS: Mat3 = [
  [0.819022437996703, 0.3619062600528904, -0.1288737815209879],
  [0.0329836539323885, 0.9292868615863434, 0.0361446663506424],
  [0.0481771893596242, 0.2642395317527308, 0.6335478284694309],
]
const LMS_TO_OKLAB: Mat3 = [
  [0.210454268309314, 0.7936177747023054, -0.0040720430116193],
  [1.9779985324311684, -2.42859224204858, 0.450593709617411],
  [0.0259040424655478, 0.7827717124575296, -0.8086757549230774],
]
const LMS_TO_XYZ: Mat3 = [
  [1.2268798758459243, -0.5578149944602171, 0.2813910456659647],
  [-0.0405757452148008, 1.112286803280317, -0.0717110580655164],
  [-0.0763729366746601, -0.4214933324022432, 1.5869240198367816],
]
const OKLAB_TO_LMS: Mat3 = [
  [1, 0.3963377773761749, 0.2158037573099136],
  [1, -0.1055613458156586, -0.0638541728258133],
  [1, -0.0894841775298119, -1.2914855480194092],
]

/** OKLCH hue is powerless (treated as missing) below this chroma. Shadgentic constant. */
export const ACHROMATIC_CHROMA_EPSILON = 4e-6

// Sign-preserving transfer functions (CSS Color 4) so out-of-range values round-trip.
const decode = (c: number) => {
  const a = Math.abs(c)
  return a <= 0.04045 ? c / 12.92 : Math.sign(c) * ((a + 0.055) / 1.055) ** 2.4
}
const encode = (c: number) => {
  const a = Math.abs(c)
  return a <= 0.0031308 ? 12.92 * c : Math.sign(c) * (1.055 * a ** (1 / 2.4) - 0.055)
}

function toOklab(c: Color): Vec3 {
  switch (c.space) {
    case "oklab":
      return c.components
    case "oklch": {
      const [l, ch, h] = c.components
      // A missing (powerless) hue contributes nothing; treat it as 0.
      const r = Number.isNaN(h) ? 0 : (h * Math.PI) / 180
      return [l, ch * Math.cos(r), ch * Math.sin(r)]
    }
    case "srgb":
      return linearToOklab(c.components.map(decode) as unknown as Vec3)
    case "srgb-linear":
      return linearToOklab(c.components)
  }
}

function linearToOklab(rgb: Vec3): Vec3 {
  return xyzToOklab(mul(LIN_SRGB_TO_XYZ, rgb))
}

/** CIE XYZ (D65) to OKLab. Exposed for verification against published reference vectors. */
export function xyzToOklab(xyz: Vec3): Vec3 {
  return mul(LMS_TO_OKLAB, mul(XYZ_TO_LMS, xyz).map(Math.cbrt) as unknown as Vec3)
}

function oklabToLinear(lab: Vec3): Vec3 {
  const lms = mul(OKLAB_TO_LMS, lab).map((v) => v ** 3) as unknown as Vec3
  return mul(XYZ_TO_LIN_SRGB, mul(LMS_TO_XYZ, lms))
}

/** Converts a color to another space. Hue of achromatic OKLCH results is reported as NaN (missing). */
export function convert(c: Color, space: ColorSpace): Color {
  if (c.space === space) return c
  const lab = toOklab(c)
  let components: Vec3
  switch (space) {
    case "oklab":
      components = lab
      break
    case "oklch": {
      const chroma = Math.hypot(lab[1], lab[2])
      const hue = chroma < ACHROMATIC_CHROMA_EPSILON ? Number.NaN : ((Math.atan2(lab[2], lab[1]) * 180) / Math.PI + 360) % 360
      components = [lab[0], chroma, hue]
      break
    }
    case "srgb-linear":
      components = oklabToLinear(lab)
      break
    case "srgb":
      components = oklabToLinear(lab).map(encode) as unknown as Vec3
      break
  }
  return { space, components, alpha: c.alpha }
}

/** Euclidean distance in OKLab (deltaEOK), ignoring alpha. */
export function deltaEOK(a: Color, b: Color): number {
  const x = toOklab(a)
  const y = toOklab(b)
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}

export function inSrgbGamut(c: Color, epsilon = 0): boolean {
  return convert(c, "srgb").components.every((v) => v >= -epsilon && v <= 1 + epsilon)
}

/**
 * Per-channel clamping to the sRGB cube. Not a perceptual operation: it can shift hue and
 * lightness. Records whether anything changed.
 */
export function clampToSrgb(c: Color): { color: Color; clamped: boolean } {
  const srgb = convert(c, "srgb")
  const components = srgb.components.map((v) => Math.min(1, Math.max(0, v))) as unknown as Vec3
  const clamped = components.some((v, i) => v !== srgb.components[i])
  return { color: { space: "srgb", components, alpha: Math.min(1, Math.max(0, c.alpha)) }, clamped }
}

/**
 * Perceptual gamut mapping to sRGB: the CSS Color 4 binary search that reduces OKLCH chroma at
 * constant lightness and hue until the clipped color is within a just-noticeable difference.
 * Deterministic: fixed constants and iteration bounds.
 */
export function gamutMapToSrgb(c: Color): { color: Color; mapped: boolean } {
  const JND = 0.02
  const EPSILON = 0.0001
  const origin = convert(c, "oklch")
  const [l] = origin.components
  if (l >= 1) return { color: { space: "srgb", components: [1, 1, 1], alpha: c.alpha }, mapped: !inSrgbGamut(c) }
  if (l <= 0) return { color: { space: "srgb", components: [0, 0, 0], alpha: c.alpha }, mapped: !inSrgbGamut(c) }
  if (inSrgbGamut(origin)) return { color: convert(origin, "srgb"), mapped: false }
  const clip = (x: Color) => clampToSrgb(x).color
  let current = origin
  let clipped = clip(current)
  if (deltaEOK(clipped, current) < JND) return { color: clipped, mapped: true }
  let min = 0
  let max = origin.components[1]
  let minInGamut = true
  for (let i = 0; i < 100 && max - min > EPSILON; i++) {
    const chroma = (min + max) / 2
    current = { space: "oklch", components: [l, chroma, origin.components[2]], alpha: c.alpha }
    if (minInGamut && inSrgbGamut(current)) {
      min = chroma
      continue
    }
    clipped = clip(current)
    const e = deltaEOK(clipped, current)
    if (e < JND) {
      if (JND - e < EPSILON) return { color: clipped, mapped: true }
      minInGamut = false
      min = chroma
    } else max = chroma
  }
  return { color: clip(current), mapped: true }
}
