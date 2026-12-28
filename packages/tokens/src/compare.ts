// Value parity comparison with fixed, declared tolerances. Mismatches are reported as found;
// tolerances are never loosened to pass. Value parity is not component or configuration
// conformance.

import { convert, deltaEOK, inSrgbGamut } from "./color.ts"
import type { ResolvedValue } from "./evaluate.ts"
import { round6 } from "./serialize.ts"
import { convertDimension, DEFAULT_DIMENSION_CONTEXT, type DimensionContext } from "./units.ts"

export const PARITY_TOLERANCES = Object.freeze({
  /** Largest absolute difference of gamma-encoded sRGB channels. */
  colorChannel: 0.002,
  alpha: 0.001,
  dimensionPx: 1e-6,
  number: 1e-6,
})

export type ParityResult =
  | { status: "match" | "mismatch"; type: ResolvedValue["type"]; details: Record<string, number | boolean | string> }
  | { status: "incomparable"; reason: string }

export function compareValues(expected: ResolvedValue, actual: ResolvedValue, dimensions: DimensionContext = DEFAULT_DIMENSION_CONTEXT): ParityResult {
  // CSS writes a font weight as a bare number.
  if (expected.type === "fontWeight" && actual.type === "number") actual = { type: "fontWeight", fontWeight: actual.number }
  if (actual.type === "fontWeight" && expected.type === "number") expected = { type: "fontWeight", fontWeight: expected.number }
  if (expected.type !== actual.type) return { status: "incomparable", reason: `type ${expected.type} vs ${actual.type}` }
  const t = PARITY_TOLERANCES
  switch (expected.type) {
    case "color": {
      const a = convert(expected.color, "srgb")
      const b = convert((actual as typeof expected).color, "srgb")
      const channel = Math.max(...a.components.map((v, i) => Math.abs(v - b.components[i]!)))
      const alpha = Math.abs(a.alpha - b.alpha)
      return {
        status: channel <= t.colorChannel && alpha <= t.alpha ? "match" : "mismatch",
        type: "color",
        details: {
          maxChannelDelta: round6(channel),
          alphaDelta: round6(alpha),
          deltaEOK: round6(deltaEOK(expected.color, (actual as typeof expected).color)),
          expectedInSrgbGamut: inSrgbGamut(expected.color, 1e-9),
          actualInSrgbGamut: inSrgbGamut((actual as typeof expected).color, 1e-9),
        },
      }
    }
    case "dimension": {
      const a = convertDimension(expected.dimension, "px", dimensions)
      const b = convertDimension((actual as typeof expected).dimension, "px", dimensions)
      if (!a.ok || !b.ok) return { status: "incomparable", reason: "dimension context missing for conversion to px" }
      const delta = Math.abs(a.value.value - b.value.value)
      return { status: delta <= t.dimensionPx ? "match" : "mismatch", type: "dimension", details: { deltaPx: round6(delta) } }
    }
    case "number": {
      const delta = Math.abs(expected.number - (actual as typeof expected).number)
      return { status: delta <= t.number ? "match" : "mismatch", type: "number", details: { delta: round6(delta) } }
    }
    default: {
      const equal = JSON.stringify(expected) === JSON.stringify(actual)
      return { status: equal ? "match" : "mismatch", type: expected.type, details: { exact: equal } }
    }
  }
}
