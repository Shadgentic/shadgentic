// Presentation of dataset values. Formats only; it never evaluates conditions or resolves tokens.

import type { Obj } from "./types"

const local = (id: string) => id.replace(/^(prop|state|part)\./, "")
const config = (id: string) => id.split(".").slice(-1)[0]!

/** A readable form of a contract condition, e.g. `variant ∈ {outline} and hover`. */
export function formatCondition(c: Obj | undefined): string {
  if (!c) return "always"
  if (c.all) return (c.all as Obj[]).map(formatCondition).join(" and ")
  if (c.any) return `(${(c.any as Obj[]).map(formatCondition).join(" or ")})`
  if (c.not) return `not ${formatCondition(c.not)}`
  if (c.prop) return `${local(c.prop)} ∈ {${(c.in as unknown[]).join(", ")}}`
  if (c.state) return local(c.state)
  if (c.context) return `${config(c.context)} ∈ {${(c.in as string[]).map(config).join(", ")}}`
  if (c.part) return `${local(c.part)} ${c.present ? "present" : "absent"}`
  return JSON.stringify(c)
}

/** CSS for a serialized resolved color, for swatches only. */
export function colorCss(v: unknown): string | undefined {
  const c = v as { type?: string; space?: string; components?: (number | null)[]; alpha?: number } | null
  if (!c || c.type !== "color" || !c.components) return undefined
  const [a, b, h] = c.components.map((x) => (x === null ? "none" : x))
  const alpha = c.alpha ?? 1
  if (c.space === "srgb") return `color(srgb ${a} ${b} ${h} / ${alpha})`
  if (c.space === "oklch") return `oklch(${a} ${b} ${h} / ${alpha})`
  if (c.space === "oklab") return `oklab(${a} ${b} ${h} / ${alpha})`
  return undefined
}

/** A short text for a serialized resolved value. */
export function valueText(v: unknown): string {
  const x = v as Obj | null
  if (!x) return "—"
  if (x.type === "dimension") return `${x.value}${x.unit}`
  if (x.type === "number") return String(x.value)
  if (x.type === "fontWeight") return String(x.fontWeight)
  if (x.type === "color") return colorCss(x) ?? "color"
  return JSON.stringify(x)
}

export const slugOf = (componentId: string) => componentId.replace(/^sg\.component\./, "")
export const componentIdOf = (slug: string) => ["sg", "component", slug].join(".")
// Built at runtime, like componentIdOf, so no unpublished id is a literal in the public build.
export const patternIdOf = (path: readonly string[]) => ["sg", "pattern", ...path].join(".")
export const shortDigest = (d: string) => d.replace(/^sha256:/, "").slice(0, 12)
