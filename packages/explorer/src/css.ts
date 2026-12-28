// CSS text for resolved values. Formatting only: values come from the token engine.

import { round6, type ResolvedValue } from "@shadgentic/tokens"

const n = (x: number) => (Number.isNaN(x) ? "none" : String(round6(x)))

export function cssValue(v: ResolvedValue): string | undefined {
  switch (v.type) {
    case "color": {
      const [a, b, c] = v.color.components
      const alpha = round6(v.color.alpha)
      if (v.color.space === "srgb") return `color(srgb ${n(a)} ${n(b)} ${n(c)} / ${alpha})`
      if (v.color.space === "srgb-linear") return `color(srgb-linear ${n(a)} ${n(b)} ${n(c)} / ${alpha})`
      if (v.color.space === "oklab") return `oklab(${n(a)} ${n(b)} ${n(c)} / ${alpha})`
      return `oklch(${n(a)} ${n(b)} ${n(c)} / ${alpha})`
    }
    case "dimension":
      return `${n(v.dimension.value)}${v.dimension.unit}`
    case "number":
      return n(v.number)
    case "fontWeight":
      return String(v.fontWeight)
    case "fontFamily":
      return cssFontFamily(v.fontFamily)
    case "string":
      return JSON.stringify(v.string)
  }
}

/** CSS generic family keywords: written unquoted; every other entry is a family name (docs/specs/typography-vocabulary.md §4). */
export const GENERIC_FAMILIES: ReadonlySet<string> = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "math", "emoji", "fangsong"])

/**
 * An ordered font-family stack as CSS (typography-vocabulary.md §7): generic families unquoted, every
 * family name double-quoted with `"` and `\` escaped, entries joined by ", "; order is kept as written.
 */
export function cssFontFamily(stack: readonly string[]): string {
  return stack
    .map((f) => {
      if (GENERIC_FAMILIES.has(f)) return f
      if (/[\u0000-\u001f\u007f]/.test(f)) throw new Error(`Font family name ${JSON.stringify(f)} contains a control character.`)
      return `"${f.replace(/[\\"]/g, (c) => `\\${c}`)}"`
    })
    .join(", ")
}

/** A letter-spacing value as CSS (typography-vocabulary.md §7): a keyword as is, zero as 0, otherwise <number><unit>. */
export function cssLetterSpacing(v: { value: number; unit: string } | "normal" | "inherit"): string {
  if (typeof v === "string") return v
  const x = round6(v.value)
  return x === 0 ? "0" : `${x}${v.unit}`
}
