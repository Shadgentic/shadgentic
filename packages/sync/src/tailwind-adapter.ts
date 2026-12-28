// The Tailwind adapter: the one place that knows Tailwind's theme variable names. Tokens, the code
// binding, Studio and `shadgentic check` only know our variables (--base-<scale>-<step> in :root, and
// one variable per component token); the stylesheet's @theme inline exposes them under the names
// Tailwind's utilities read, so components keep shadcn's classes unchanged. A Tailwind major that
// renames its theme variables changes only these tables (test/tailwind-adapter.test.ts names the
// lines that broke), then `node scripts/connect-tokens.ts --scales` regenerates the stylesheet.

import type { InputDocument } from "@shadgentic/validation"
import { tokenSetsOf } from "./specification.ts"

type Obj = Record<string, any>

/** A base scale exposed to Tailwind: our variable, Tailwind's theme variable (`*` is the step) and a class that reads it. */
export interface Scale {
  family: string
  variable: string
  theme: string
  /**
   * A scale Tailwind reads as a ratio of another scale's step (the line height that comes with a text
   * size is a unitless ratio, so text nested at another size scales with it): the binding maps each
   * token with css-ratio over the token of the same step in this family; tokens and Figma stay in px.
   */
  per?: string
  /** A number scale Tailwind reads as a percentage (opacity 50 is 50%): the binding maps it with css-variable and unit "%". */
  unit?: "%"
  /** A class of the scale and the CSS property it sets, to check that the class reads our variable. */
  probe: { class: string; property: string }
  /** Only these steps: the others already have a Tailwind name another token owns (shadcn's rounded-lg follows the radius setting). */
  only?: readonly string[]
}

export const SCALES: readonly Scale[] = [
  { family: "sg.token.base.font-weight", variable: "--base-font-weight-*", theme: "--font-weight-*", probe: { class: "font-*", property: "font-weight" } },
  { family: "sg.token.base.font-size", variable: "--base-font-size-*", theme: "--text-*", probe: { class: "text-*", property: "font-size" } },
  { family: "sg.token.base.line-height", variable: "--base-line-height-*", theme: "--text-*--line-height", per: "sg.token.base.font-size", probe: { class: "text-*", property: "line-height" } },
  // Named line heights (leading-snug) are unitless ratios in tokens and code; Figma can't bind a ratio to text, so its layers carry the same ratio as a percent line height.
  { family: "sg.token.base.leading", variable: "--base-leading-*", theme: "--leading-*", probe: { class: "leading-*", property: "line-height" } },
  { family: "sg.token.base.spacing", variable: "--base-spacing-*", theme: "--spacing-*", probe: { class: "p-*", property: "padding" } },
  { family: "sg.token.base.border-width", variable: "--base-border-width-*", theme: "--border-width-*", probe: { class: "border-*", property: "border-width" } },
  { family: "sg.token.base.opacity", variable: "--base-opacity-*", theme: "--opacity-*", unit: "%", probe: { class: "opacity-*", property: "opacity" } },
  { family: "sg.token.base.ring-width", variable: "--base-ring-width-*", theme: "--ring-width-*", probe: { class: "ring-*", property: "--tw-ring-shadow" } },
  { family: "sg.token.base.radius", variable: "--base-radius-*", theme: "--radius-*", only: ["none", "xs", "full"], probe: { class: "rounded-*", property: "border-radius" } },
  // Tailwind's palette (bg-blue-600): a class swap to a palette colour is a change to a scale token, and the value comes from the design system.
  { family: "sg.token.base.color", variable: "--base-color-*", theme: "--color-*", probe: { class: "bg-*", property: "background-color" } },
]

/** Tailwind theme namespace and utility prefix for each bound style property (component tokens). */
export const UTILITY: Record<string, { ns: string; prefix: string }> = {
  "background-color": { ns: "color", prefix: "bg" },
  "foreground-color": { ns: "color", prefix: "text" },
  "border-color": { ns: "color", prefix: "border" },
  "ring-color": { ns: "color", prefix: "ring" },
  radius: { ns: "radius", prefix: "rounded" },
  "border-width": { ns: "border-width", prefix: "border" },
  "border-block-start-width": { ns: "border-width", prefix: "border-t" },
  "border-block-end-width": { ns: "border-width", prefix: "border-b" },
  "ring-width": { ns: "ring-width", prefix: "ring" },
  "padding-inline-start": { ns: "spacing", prefix: "ps" },
  "padding-inline-end": { ns: "spacing", prefix: "pe" },
  "padding-block": { ns: "spacing", prefix: "py" },
  "padding-block-start": { ns: "spacing", prefix: "pt" },
  "padding-block-end": { ns: "spacing", prefix: "pb" },
  gap: { ns: "spacing", prefix: "gap" },
  height: { ns: "spacing", prefix: "h" },
  "min-height": { ns: "spacing", prefix: "min-h" },
  width: { ns: "spacing", prefix: "w" },
  "icon-size": { ns: "spacing", prefix: "size" },
  "translate-y": { ns: "spacing", prefix: "translate-y" },
  "font-size": { ns: "text", prefix: "text" },
  "line-height": { ns: "leading", prefix: "leading" },
  "font-weight": { ns: "font-weight", prefix: "font" },
  opacity: { ns: "opacity", prefix: "opacity" },
}

/** The scale a token belongs to, if any. */
export const scaleOf = (token: string) => SCALES.find((s) => token.startsWith(`${s.family}.`) && (!s.only || s.only.includes(stepOf(s, token))))

// A nested step is one name in CSS: sg.token.base.color.blue.600 → blue-600.
const stepOf = (scale: Scale, token: string) => token.slice(scale.family.length + 1).replaceAll(".", "-")
/** The step as a class writes it: token step 1-5 is the class 1.5. */
export const classStep = (scale: Scale, token: string) => stepOf(scale, token).replace(/^(\d+)-(\d+)$/, "$1.$2")
/** The token a ratio scale's token is read against: sg.token.base.line-height.sm → sg.token.base.font-size.sm. */
export const perToken = (scale: Scale, token: string) => (scale.per ? `${scale.per}.${stepOf(scale, token)}` : undefined)
/** Our variable for a scale token: sg.token.base.spacing.1-5 → --base-spacing-1-5. */
export const scaleVariable = (scale: Scale, token: string) => scale.variable.replace("*", stepOf(scale, token))
/** The @theme inline declaration exposing it to Tailwind: --spacing-1\.5: var(--base-spacing-1-5). */
export const themeLine = (scale: Scale, token: string) => `  ${scale.theme.replace("*", classStep(scale, token).replace(".", "\\."))}: var(${scaleVariable(scale, token)});`
/** The class the adapter test compiles for a scale token: p-1.5. */
export const probeClass = (scale: Scale, token: string) => scale.probe.class.replace("*", classStep(scale, token))

/**
 * Every @theme inline line the contracts need for Tailwind's classes to read our variables: each base
 * scale token (themeLine), each semantic color (bg-primary reads --primary), and each component token
 * under the namespace of the properties its component binds it to (px-button-px reads --button-px). A
 * variable that already has Tailwind's name (--radius-lg) needs no line.
 */
export function themeLines(codeBinding: Obj, documents: readonly InputDocument[]): string[] {
  const variable = new Map(((codeBinding.tokens ?? []) as Obj[]).filter((m) => m.transform?.params?.name).map((m) => [m.token as string, m.transform.params.name as string]))
  const tokens = new Map(tokenSetsOf(documents).flatMap((f) => (JSON.parse(f.content).tokens as Obj[]).map((t) => [t.id as string, t])))
  const lines = new Set<string>()
  const expose = (ns: string, v: string) => {
    if (v !== `--${ns}` && !v.startsWith(`--${ns}-`)) lines.add(`--${ns}-${v.slice(2)}: var(${v});`)
  }
  for (const [token, v] of variable) {
    const scale = scaleOf(token)
    if (scale) lines.add(themeLine(scale, token).trim())
    else if (tokens.get(token)?.tier === "semantic" && tokens.get(token)?.type === "color") expose("color", v)
  }
  for (const d of documents.filter((d) => d.path.startsWith("contracts/components/"))) {
    for (const b of (JSON.parse(d.content).tokenBindings ?? []) as Obj[]) {
      const v = b.token && !scaleOf(b.token) ? variable.get(b.token) : undefined
      if (v && UTILITY[b.property]) expose(UTILITY[b.property]!.ns, v)
    }
  }
  return [...lines]
}

/** The themeLines missing from the stylesheet's @theme inline, or declared there with another value. */
export function verifyTheme(css: string, codeBinding: Obj, documents: readonly InputDocument[]): string[] {
  const start = css.indexOf("@theme inline {")
  const block = start < 0 ? "" : css.slice(start, css.indexOf("}", start))
  const declared = new Map([...block.matchAll(/(--[^\s:]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
  return themeLines(codeBinding, documents).flatMap((line) => {
    const [name, value] = line.slice(0, -1).split(/:\s*/) as [string, string]
    const has = declared.get(name)
    return has === value ? [] : [`${name}: ${has === undefined ? "missing from @theme inline" : `is ${has}`}, expected ${value} (Tailwind's classes would not read the token)`]
  })
}
