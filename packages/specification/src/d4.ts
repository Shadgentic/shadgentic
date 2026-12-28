// D4 analysis: Mode colors stored as raw sRGB literals. A literal is replaced by a canonical
// reference or derived expression only when the relationship is verified:
//   1. the candidate expression reproduces the Figma literal within the parity tolerances
//      (after srgb-clip, because Figma stores clipped colors), and
//   2. the component's code expresses the same relationship (same token, factor, utility,
//      state and color mode), and
//   3. exactly one candidate satisfies both.
// Anything else stays a raw literal and remains an open D4 finding, with the reason recorded.

import { clampToSrgb, compareValues, mix, type Color, type ResolvedValue } from "@shadgentic/tokens"
import type { Snapshot } from "@shadgentic/tokens"

type Obj = Record<string, any>

export interface D4Input {
  snapshot: Snapshot
  /** Canonical resolved value of a token in a color mode ("Light" or "Dark"). */
  resolve: (tokenId: string, mode: string) => ResolvedValue | undefined
  /** Token id per Figma variable (collection::name). */
  tokenOf: ReadonlyMap<string, string>
  /** CSS custom property name (without --) per token, from the code binding. */
  cssNameOf: ReadonlyMap<string, string>
  /** Component source text by component name (ui or ai-elements), when it exists. */
  componentSource: (component: string) => { path: string; text: string } | undefined
}

export interface D4Mode {
  mode: string
  status: "alias" | "verified" | "candidate" | "ambiguous" | "unmatched"
  value?: Obj
  evidence?: string
  candidates?: string[]
  /** A code relationship that exists but does not reproduce the Figma value. */
  nearest?: { code: string; maxChannelDelta: number }
}

export interface D4Finding {
  variable: string
  token: string
  status: "replaced" | "kept-raw"
  reason?: string
  modes: D4Mode[]
}

const STATES = [
  ["hover", ["hover"]],
  ["focus", ["focus-visible", "focus"]],
  ["invalid", ["aria-invalid"]],
  ["disabled", ["disabled"]],
] as const

function utilityHint(name: string): string | undefined {
  const last = name.split("/").slice(-1)[0]!
  if (/(^|-)ring($|-)/.test(last)) return "ring"
  if (/(^|-)border($|-)/.test(last)) return "border"
  if (/(^|-)bg($|-)/.test(last)) return "bg"
  if (/(^|-)(fg|desc|description)($|-)/.test(last)) return "text"
  return undefined
}

function stateOf(name: string): string | undefined {
  const last = name.split("/").slice(-2).join("/")
  return STATES.find(([s]) => last.includes(s))?.[0]
}

interface ClassUse {
  cls: string
  dark: boolean
  state?: string
  utility: string
  arg: string
}

function classUses(text: string): ClassUse[] {
  const out: ClassUse[] = []
  for (const cls of new Set(text.split(/[\s"'`]+/))) {
    const parts = cls.split(/:(?![^[]*\])/)
    const util = parts.at(-1)!
    const m = /^(bg|border|ring|text)-(.+)$/.exec(util)
    if (!m) continue
    const prefixes = parts.slice(0, -1)
    const state = STATES.find(([, ps]) => prefixes.some((p) => (ps as readonly string[]).includes(p)))?.[0]
    out.push({ cls, dark: prefixes.includes("dark"), state, utility: m[1]!, arg: m[2]! })
  }
  return out
}

const srgbOf = (v: { color: { components: number[]; alpha: number } }): ResolvedValue => ({
  type: "color",
  color: { space: "srgb", components: [v.color.components[0]!, v.color.components[1]!, v.color.components[2]!], alpha: v.color.alpha },
})
const clipped = (c: Color): ResolvedValue => ({ type: "color", color: clampToSrgb(c).color })
const matches = (expected: ResolvedValue, figma: ResolvedValue) => compareValues(figma, expected).status === "match"

export function analyzeD4(input: D4Input): D4Finding[] {
  const { snapshot } = input
  const variables = snapshot.variables
  const opacity = variables
    .filter((v) => v.collection === "Primitives" && v.name.startsWith("opacity/"))
    .map((v) => ({ token: input.tokenOf.get(`Primitives::${v.name}`)!, value: (v.values.Value as { float: number }).float }))
  const sources = variables
    .filter((v) => v.collection === "Mode" && v.resolvedType === "COLOR" && !/^(alpha|component)\//.test(v.name) && !/^inverse\/(alpha|component)\//.test(v.name))
    .map((v) => input.tokenOf.get(`Mode::${v.name}`)!)
    .sort()
  const raw = variables.filter((v) => v.collection === "Mode" && v.resolvedType === "COLOR" && Object.values(v.values).some((x) => "color" in x))

  return raw.map((v) => {
    const token = input.tokenOf.get(`Mode::${v.name}`)!
    const segments = v.name.replace(/^inverse\//, "").split("/")
    const component = segments[0] === "component" ? segments[1]! : undefined
    const source = component ? input.componentSource(component) : undefined
    const uses = source ? classUses(source.text) : []
    const hint = utilityHint(v.name)
    const state = stateOf(v.name)
    const inverse = v.name.startsWith("inverse/")

    const modes: D4Mode[] = Object.entries(v.values).map(([mode, value]) => {
      if (!("color" in value)) return { mode, status: "alias" }
      const figma = srgbOf(value)
      const alpha = value.color.alpha
      // Opacity primitives are percentages; the factor must be one of their steps.
      const step = opacity.find((o) => Math.abs(o.value / 100 - alpha) < 1e-6)
      // Candidate expressions that reproduce the literal.
      const alphaCandidates = sources.filter((s) => {
        const base = input.resolve(s, mode)
        return base?.type === "color" && matches(clipped({ ...base.color, alpha: base.color.alpha * alpha }), figma)
      })
      // Code relationships for this utility, state and color mode.
      const applicable = (u: ClassUse) =>
        u.utility === hint && u.state === state && (mode === "Dark" ? u.dark || !uses.some((o) => o.dark && o.utility === u.utility && o.state === u.state) : !u.dark)
      const corroborated = inverse || !hint
        ? []
        : alphaCandidates.filter((s) => {
            const css = input.cssNameOf.get(s)
            return css !== undefined && uses.some((u) => applicable(u) && u.arg === `${css}/${Math.round(alpha * 100)}`)
          })
      const mixes = uses
        .filter(applicable)
        .map((u) => ({ u, m: /^\[color-mix\(in_(oklch|oklab|srgb),var\(--([a-z0-9-]+)\),var\(--([a-z0-9-]+)\)_(\d+(?:\.\d+)?)%\)\]$/.exec(u.arg) }))
        .filter((x) => x.m)
        .flatMap(({ u, m }) => {
          const byCss = (name: string) => [...input.cssNameOf].find(([, c]) => c === name)?.[0]
          const a = byCss(m![2]!)
          const b = byCss(m![3]!)
          if (!a || !b) return []
          const ca = input.resolve(a, mode)
          const cb = input.resolve(b, mode)
          if (ca?.type !== "color" || cb?.type !== "color") return []
          const p = 1 - Number(m![4]) / 100
          const result = mix(m![1] as "oklch", ca.color, cb.color, p)
          const r = compareValues(figma, clipped(result))
          return [{ cls: u.cls, ok: r.status === "match", delta: r.status === "incomparable" ? NaN : (r.details.maxChannelDelta as number), value: { derive: { op: "color-mix", space: m![1], args: [{ ref: a }, { ref: b }, { number: p }] } } }]
        })
      const mixMatches = mixes.filter((x) => x.ok)
      if (alpha === 1 && mixMatches.length === 1) return { mode, status: "verified", value: mixMatches[0]!.value, evidence: `${source!.path}: ${mixMatches[0]!.cls}` }
      if (corroborated.length === 1 && step) {
        const s = corroborated[0]!
        const css = input.cssNameOf.get(s)!
        const cls = uses.find((u) => applicable(u) && u.arg === `${css}/${Math.round(alpha * 100)}`)!.cls
        return { mode, status: "verified", value: { derive: { op: "alpha", args: [{ ref: s }, { number: step.value / 100 }] } }, evidence: `${source!.path}: ${cls}` }
      }
      if (corroborated.length > 1) return { mode, status: "ambiguous", candidates: corroborated }
      if (alphaCandidates.length) return { mode, status: alphaCandidates.length > 1 ? "ambiguous" : "candidate", candidates: alphaCandidates }
      const near = mixes.find((x) => !x.ok)
      return { mode, status: "unmatched", ...(near ? { nearest: { code: `${source!.path}: ${near.cls}`, maxChannelDelta: near.delta } } : {}) }
    })

    const literal = modes.filter((m) => m.status !== "alias")
    const replaced = literal.every((m) => m.status === "verified")
    const reason = replaced
      ? undefined
      : !source
        ? "no component code to corroborate the relationship"
        : literal.find((m) => m.status !== "verified")!.status === "unmatched"
          ? "no candidate expression reproduces the Figma value"
          : "the relationship is not corroborated by code in every literal mode"
    return { variable: `Mode/${v.name}`, token, status: replaced ? "replaced" : "kept-raw", ...(reason ? { reason } : {}), modes }
  })
}
