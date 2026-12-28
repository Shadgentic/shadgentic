// Typography foundation recipes (docs/specs/typography-vocabulary.md §14; ADR S6-102 option A).
// Derived, never hand-written: each Figma text style's bound variables are mapped to canonical
// tokens through the Figma library binding, and its unbound properties are matched to a token
// only when one resolves to exactly the same value; otherwise they are reported as not
// represented. Internal audience only: the input is Figma evidence, not a contract.

import { canonicalize, type JsonValue } from "@shadgentic/contracts"
import type { TokenEntry } from "./dataset.ts"

type Obj = Record<string, any>
type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

export interface TextStyleCapture {
  capture: "figma.text-styles"
  captureVersion: "1"
  styles: {
    name: string
    fontFamily: string
    fontStyle: string
    fontSize: number
    lineHeight: { unit: "PIXELS" | "PERCENT" | "AUTO"; value?: number }
    letterSpacing: { unit: "PIXELS" | "PERCENT"; value: number }
    boundVariables: Partial<Record<"fontFamily" | "fontSize" | "lineHeight" | "fontWeight", { collection: string; name: string }>>
  }[]
}

export type RecipeProperty = "font-family" | "font-size" | "line-height" | "font-weight" | "letter-spacing"

export interface RecipeValue {
  property: RecipeProperty
  /** bound: a Figma variable bound through the library binding; matched: an unbound Figma value equal to exactly one token; default: the CSS initial value; unrepresented: no token. */
  status: "bound" | "matched" | "default" | "unrepresented"
  token?: string
  /** The token's resolved value (light), or the CSS keyword for `default`. */
  value?: Json
  /** The Figma value as captured. */
  figma: string
  note?: string
}

export interface TypographyRecipe {
  style: string
  group: string
  values: RecipeValue[]
  limitations: string[]
}

export interface TypographyFoundation {
  recipes: TypographyRecipe[]
  notes: string[]
}

const PROPERTY = { fontFamily: "font-family", fontSize: "font-size", lineHeight: "line-height", fontWeight: "font-weight" } as const

export const TYPOGRAPHY_NOTES = [
  "A recipe never implies a heading level: semantic HTML levels are the consumer's.",
  "Figma text styles carry no colour, rule or spacing: text colour, the H2 rule and list and table spacing are not part of these recipes.",
]

export function typographyRecipes(capture: TextStyleCapture, figmaBinding: Obj, tokens: readonly TokenEntry[]): { ok: true; foundation: TypographyFoundation } | { ok: false; errors: string[] } {
  if (capture?.capture !== "figma.text-styles" || capture.captureVersion !== "1" || !Array.isArray(capture.styles)) return { ok: false, errors: ["Text-style capture is not a figma.text-styles version 1 capture."] }
  const byVariable = new Map(((figmaBinding.variables ?? []) as Obj[]).map((v) => [`${v.collection}::${v.name}`, v.token as string]))
  const entries = new Map(tokens.map((t) => [t.id, t]))
  const light = (id: string) => entries.get(id)?.resolved?.light ?? null
  const errors: string[] = []
  const same = (a: Json, b: Json) => canonicalize(a as JsonValue) === canonicalize(b as JsonValue)
  // An unbound Figma value names a token only when exactly one semantic token (or, failing that,
  // exactly one token of any tier) matches it; recipes are written in semantic tokens.
  const single = (hits: TokenEntry[]) => {
    const semantic = hits.filter((t) => t.tier === "semantic")
    return semantic.length === 1 ? semantic[0]!.id : semantic.length === 0 && hits.length === 1 ? hits[0]!.id : undefined
  }
  const unique = (type: string, value: Json) => single(tokens.filter((t) => t.type === type && same((t.resolved?.light ?? null) as Json, value)))

  const recipes = capture.styles.map((s): TypographyRecipe => {
    const values: RecipeValue[] = []
    const limitations: string[] = []
    for (const [key, property] of Object.entries(PROPERTY) as [keyof typeof PROPERTY, RecipeProperty][]) {
      const bound = s.boundVariables[key]
      const figma = key === "fontFamily" ? s.fontFamily : key === "fontSize" ? `${s.fontSize}px` : key === "lineHeight" ? figmaLength(s.lineHeight) : s.fontStyle
      if (bound) {
        const token = byVariable.get(`${bound.collection}::${bound.name}`)
        if (!token || !entries.has(token)) {
          errors.push(`${s.name}: bound variable ${bound.collection}::${bound.name} has no token in the Figma library binding.`)
          continue
        }
        values.push({ property, status: "bound", token, value: light(token), figma })
        continue
      }
      if (key === "fontFamily") {
        const first = (t: TokenEntry) => ((t.resolved?.light as Obj | null)?.fontFamily as string[] | undefined)?.[0]
        const token = single(tokens.filter((t) => t.type === "fontFamily" && first(t) === s.fontFamily))
        values.push(token ? { property, status: "matched", token, value: light(token), figma, note: "The family is not bound to a variable in Figma; the token's first family matches." } : { property, status: "unrepresented", figma, note: "No single semantic token's first family matches." })
      } else if (key === "lineHeight") {
        values.push({ property, status: "unrepresented", figma, note: "The line height is not bound to a variable in Figma." })
        limitations.push(`Line height ${figma} is unbound.`)
      } else if (key === "fontWeight") {
        values.push({ property, status: "unrepresented", figma, note: "The weight is not bound to a variable in Figma." })
      } else {
        values.push({ property, status: "unrepresented", figma })
      }
    }
    const ls = s.letterSpacing
    if (ls.value === 0) values.push({ property: "letter-spacing", status: "default", value: "normal", figma: `${ls.value}%` })
    else if (ls.unit === "PERCENT") {
      const em: Json = { type: "dimension", unit: "em", value: ls.value / 100 }
      const token = unique("dimension", em)
      values.push(
        token
          ? { property: "letter-spacing", status: "matched", token, value: light(token), figma: `${ls.value}%`, note: "Figma tracking is a literal percentage of the font size; an em token cannot be a Figma variable (§8)." }
          : { property: "letter-spacing", status: "unrepresented", figma: `${ls.value}%`, note: "No em token resolves to this tracking." },
      )
    } else values.push({ property: "letter-spacing", status: "unrepresented", figma: `${ls.value}px`, note: "Pixel tracking has no token." })
    if (/italic/i.test(s.fontStyle)) limitations.push("Italic: the style vocabulary has no font-style property.")
    return { style: s.name, group: s.name.split("/")[0]!, values, limitations }
  })
  return errors.length ? { ok: false, errors } : { ok: true, foundation: { recipes, notes: TYPOGRAPHY_NOTES } }
}

function figmaLength(l: TextStyleCapture["styles"][number]["lineHeight"]): string {
  return l.unit === "PIXELS" ? `${l.value}px` : l.unit === "PERCENT" ? `${l.value}%` : "auto"
}
