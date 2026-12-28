// Dimension resolution. 16 px is the default root font size, not a constraint: callers pass an
// explicit context. em and % convert only when their basis is supplied.

export type Unit = "px" | "rem" | "em" | "%"

export interface Dimension {
  value: number
  unit: Unit
}

export interface DimensionContext {
  /** Root font size in px, for rem. Default 16. */
  rootFontSizePx: number
  /** Element font size in px, for em. No default. */
  emBasisPx?: number
  /** Reference length in px, for %. No default. */
  percentBasisPx?: number
}

export const DEFAULT_DIMENSION_CONTEXT: DimensionContext = { rootFontSizePx: 16 }

/** px per unit, or undefined when the context lacks the basis. */
function pxPer(unit: Unit, ctx: DimensionContext): number | undefined {
  switch (unit) {
    case "px":
      return 1
    case "rem":
      return ctx.rootFontSizePx
    case "em":
      return ctx.emBasisPx
    case "%":
      return ctx.percentBasisPx === undefined ? undefined : ctx.percentBasisPx / 100
  }
}

export type Conversion = { ok: true; value: Dimension } | { ok: false; reason: "missing-context"; unit: Unit }

/** Converts `d` to `unit`. Same-unit conversion never needs context. */
export function convertDimension(d: Dimension, unit: Unit, ctx: DimensionContext = DEFAULT_DIMENSION_CONTEXT): Conversion {
  if (d.unit === unit) return { ok: true, value: d }
  const from = pxPer(d.unit, ctx)
  if (from === undefined) return { ok: false, reason: "missing-context", unit: d.unit }
  const to = pxPer(unit, ctx)
  if (to === undefined) return { ok: false, reason: "missing-context", unit }
  return { ok: true, value: { value: (d.value * from) / to, unit } }
}
