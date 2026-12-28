// Deterministic numeric serialization. Rounding happens only here and in comparison reports,
// never during evaluation.

import type { ResolvedValue } from "./evaluate.ts"

/** Rounds half away from zero to 6 decimals; -0 becomes 0. */
export function round6(x: number): number {
  const r = (Math.sign(x) * Math.round(Math.abs(x) * 1e6)) / 1e6
  return Object.is(r, -0) ? 0 : r
}

/** JSON-ready form of a resolved value. A missing (powerless) hue serializes as null. */
export function serializeResolved(v: ResolvedValue): unknown {
  switch (v.type) {
    case "color":
      return {
        type: "color",
        space: v.color.space,
        components: v.color.components.map((c) => (Number.isNaN(c) ? null : round6(c))),
        alpha: round6(v.color.alpha),
      }
    case "dimension":
      return { type: "dimension", value: round6(v.dimension.value), unit: v.dimension.unit }
    case "number":
      return { type: "number", value: round6(v.number) }
    default:
      return v
  }
}
