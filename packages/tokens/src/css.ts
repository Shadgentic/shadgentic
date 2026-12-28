// Minimal reader for the custom properties in globals.css. Supports exactly the value forms
// that file uses; anything else is reported as unparsed, never guessed.

import type { ResolvedValue } from "./evaluate.ts"

export type CssValue = { ok: true; value: ResolvedValue } | { ok: false; raw: string }

/** Custom properties declared directly in the first block for `selector`. */
export function customProperties(css: string, selector: string): Map<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const block = new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)
  const out = new Map<string, string>()
  if (!block) return out
  for (const m of block[2]!.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.trim())
  return out
}

/**
 * Parses `oklch(L[%] C H|none [/ A[%]])` (a `none` hue is missing, NaN), `#000`, `#fff`, `<n>rem`, `<n>px`, a bare `<n>` or `<n>%` (a number) and `calc(var(--x) * k)` (with `vars`
 * supplying --x). Returns unparsed for anything else.
 */
export function parseCssValue(raw: string, vars: ReadonlyMap<string, string> = new Map()): CssValue {
  const oklch = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+|none)\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/.exec(raw)
  if (oklch) {
    const l = Number(oklch[1]) / (oklch[2] ? 100 : 1)
    const alpha = oklch[5] === undefined ? 1 : Number(oklch[5]) / (oklch[6] ? 100 : 1)
    return { ok: true, value: { type: "color", color: { space: "oklch", components: [l, Number(oklch[3]), oklch[4] === "none" ? Number.NaN : Number(oklch[4])], alpha } } }
  }
  if (raw === "#000" || raw === "#fff") {
    const c = raw === "#fff" ? 1 : 0
    return { ok: true, value: { type: "color", color: { space: "srgb", components: [c, c, c], alpha: 1 } } }
  }
  const dim = /^(-?[\d.]+)(rem|px)$/.exec(raw)
  if (dim) return { ok: true, value: { type: "dimension", dimension: { value: Number(dim[1]), unit: dim[2] as "rem" | "px" } } }
  if (/^-?\d*\.?\d+$/.test(raw)) return { ok: true, value: { type: "number", number: Number(raw) } }
  // A percentage is a number on the 0-100 scale (opacity 50 is 50%).
  if (/^-?\d*\.?\d+%$/.test(raw)) return { ok: true, value: { type: "number", number: Number(raw.slice(0, -1)) } }
  const calc = /^calc\(var\((--[a-z0-9-]+)\)\s*\*\s*([\d.]+)\)$/.exec(raw)
  if (calc) {
    const base = vars.get(calc[1]!)
    const inner = base === undefined ? undefined : parseCssValue(base, vars)
    if (inner?.ok && inner.value.type === "dimension") {
      return { ok: true, value: { type: "dimension", dimension: { value: inner.value.dimension.value * Number(calc[2]), unit: inner.value.dimension.unit } } }
    }
  }
  if (/^var\(--[a-z0-9-]+\)$/.test(raw)) {
    const target = vars.get(raw.slice(4, -1))
    if (target !== undefined) return parseCssValue(target, vars)
  }
  return { ok: false, raw }
}
