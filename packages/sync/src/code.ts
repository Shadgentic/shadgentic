// Code → proposal (M2, M6). A token change written by hand (the CLI's `propose`): one slot of an
// existing token gets a new CSS value or a reference to another token of the same type. A slot that
// follows another token gets its own value only when asked explicitly (`detach`); an expression is
// never replaced. Values are quantized to 32-bit floats, as Figma stores them, so that the approved
// value survives the round trip to Figma exactly.

import { parseCssValue } from "@shadgentic/tokens"
import { convert } from "@shadgentic/tokens"
import { newStepProblem } from "./addition.ts"
import { slotKey } from "./apply.ts"
import { scaleOf } from "./tailwind-adapter.ts"
import type { TokenSetFile } from "./figma.ts"
import { connectedToCode, digestText, NOT_CONNECTED, SCALE_ONLY, scaleRoots, takesValue, withId, type Change, type Json, type Intent, type Proposal } from "./proposal.ts"

type Obj = Record<string, any>

/** One slot to change: a new value (`value`), or a reference to another token (`alias`). */
export interface CodeChangeRequest {
  token: string
  select?: Record<string, string>
  /** A CSS value: oklch(...), a hex color (#rgb, #rrggbb, with or without alpha), <n>px or <n>rem. */
  value?: string
  /** A token of the same type this slot should follow instead. */
  alias?: string
  /** Required to give a slot that follows another token its own value: never implied. */
  detach?: boolean
  /** Adds the token, a new step of a scale (addition.ts), with `value`: never implied, so a typo can't add one. */
  new?: boolean
}

/** A hex color as designers write it (#rgb, #rgba, #rrggbb, #rrggbbaa), as an sRGB color value. */
function hexColor(raw: string) {
  const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(raw)
  if (!m) return undefined
  const h = m[1]!.length <= 4 ? [...m[1]!].map((c) => c + c).join("") : m[1]!
  const [r, g, b, a = 255] = h.match(/../g)!.map((x) => parseInt(x, 16))
  return { ok: true as const, value: { type: "color" as const, color: { space: "srgb" as const, components: [r! / 255, g! / 255, b! / 255] as [number, number, number], alpha: a / 255 } } }
}

/** A CSS value as a canonical literal of the slot's type and form, float32-quantized. */
export function literalFromCss(value: string, type: string, current: Obj): { ok: true; literal: Json } | { ok: false; error: string } {
  const parsed = hexColor(value.trim()) ?? parseCssValue(value.trim())
  if (!parsed.ok) return { ok: false, error: `"${value}" is not a supported CSS value` }
  const v = parsed.value
  const f = Math.fround
  if (type === "color" && v.type === "color") {
    const space = (current.literal?.color?.space as string | undefined) ?? "srgb"
    if (space !== "srgb") return { ok: false, error: `the slot's color space is ${space}; only srgb literals are supported` }
    const c = convert(v.color, "srgb")
    if (c.components.some((x) => x < -1e-6 || x > 1 + 1e-6)) return { ok: false, error: `"${value}" is outside the sRGB gamut` }
    return { ok: true, literal: { literal: { color: { space: "srgb", components: c.components.map((x) => f(Math.min(1, Math.max(0, x)))), alpha: f(c.alpha) } } } }
  }
  if (type === "dimension" && v.type === "dimension") {
    const unit = current.literal?.dimension?.unit as string | undefined
    const px = v.dimension.unit === "rem" ? v.dimension.value * 16 : v.dimension.value
    if (unit !== "px") return { ok: false, error: `the slot's unit is ${unit}; only px literals are supported` }
    return { ok: true, literal: { literal: { dimension: { value: f(px), unit: "px" } } } }
  }
  if (type === "number" && v.type === "number") return { ok: true, literal: { literal: { number: f(v.number) } } }
  return { ok: false, error: `a ${v.type} value cannot change a ${type} token` }
}

export function proposeFromCode(input: { tokenSets: readonly TokenSetFile[]; requests: readonly CodeChangeRequest[]; commit: string; author: string; /** Component tokens that reach code (`connectedTokens`); none when omitted. */ connected?: ReadonlySet<string>; intent?: Intent }): { ok: true; proposal: Proposal } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const changes: Change[] = []
  const touched = new Set<string>()
  const all = new Map(input.tokenSets.flatMap((f) => (JSON.parse(f.content).tokens as Obj[]).map((t) => [t.id as string, { token: t, path: f.path }] as const)))
  const roots = scaleRoots([...all.values()].map((x) => x.token))
  const connected = input.connected ?? new Set<string>()
  for (const req of input.requests) {
    const found = all.get(req.token)
    const label = slotKey(req)
    if ((req.value === undefined) === (req.alias === undefined)) {
      errors.push(`${label}: give either a value or a token to follow`)
      continue
    }
    if (req.new) {
      if (found) errors.push(`${label}: the token exists already`)
      const problem = found ? undefined : newStepProblem(req.token)
      if (problem) errors.push(`${label}: ${problem}`)
      if (found || problem) continue
      if (req.select || req.alias !== undefined) {
        errors.push(`${label}: a new step takes a value of its own, in one definition`)
        continue
      }
      const family = scaleOf(req.token)!.family
      const sibling = [...all.values()].find((x) => (x.token.id as string).startsWith(`${family}.`))
      const lit = sibling ? literalFromCss(req.value!, sibling.token.type, sibling.token.value ?? {}) : { ok: false as const, error: "no step of its scale exists" }
      if (!lit.ok) {
        errors.push(`${label}: ${lit.error}`)
        continue
      }
      changes.push({ token: req.token, tokenSet: sibling!.path, before: null, after: lit.literal })
      touched.add(sibling!.path)
      continue
    }
    if (!found) {
      errors.push(`${label}: no such token (to add it as a new step of its scale: --new-token)`)
      continue
    }
    const { token, path } = found
    if (!connectedToCode(token, connected)) {
      errors.push(`${label}: ${NOT_CONNECTED}`)
      continue
    }
    const def = req.select
      ? (token.values as Obj[] | undefined)?.find((x) => JSON.stringify(Object.entries(x.select).sort()) === JSON.stringify(Object.entries(req.select!).sort()))?.value
      : token.value
    if (!def) {
      errors.push(`${label}: no such slot (${token.axes ? `the token varies by ${token.axes.join(", ")}` : "the token is unaxed; give no selection"})`)
      continue
    }
    if (!("literal" in def) && !("alias" in def)) {
      errors.push(`${label}: the slot is an expression; expressions can't be edited here`)
      continue
    }
    let after: Json
    if (req.alias !== undefined) {
      const target = all.get(req.alias)
      if (!target) errors.push(`${label}: no such token ${req.alias}`)
      else if (req.alias === req.token) errors.push(`${label}: a token can't follow itself`)
      else if (target.token.type !== token.type) errors.push(`${label}: ${req.alias} is a ${target.token.type} token; this one is ${token.type}`)
      if (!target || req.alias === req.token || target.token.type !== token.type) continue
      after = { alias: req.alias }
    } else {
      if (!takesValue(token, roots)) {
        errors.push(`${label}: ${SCALE_ONLY}`)
        continue
      }
      if ("alias" in def && !req.detach) {
        errors.push(`${label}: the slot follows ${def.alias}; giving it its own value must be asked for explicitly (detach)`)
        continue
      }
      // A detached slot takes the form of the value it followed (srgb color, px dimension).
      const lit = literalFromCss(req.value!, token.type, "literal" in def ? def : { literal: { color: { space: "srgb" }, dimension: { unit: "px" } } })
      if (!lit.ok) {
        errors.push(`${label}: ${lit.error}`)
        continue
      }
      after = lit.literal
    }
    if (JSON.stringify(after) === JSON.stringify(def)) continue
    changes.push({ token: req.token, tokenSet: path, ...(req.select ? { select: req.select } : {}), before: def as Json, after })
    touched.add(path)
  }
  if (errors.length) return { ok: false, errors }
  if (!changes.length) return { ok: false, errors: ["nothing changes"] }
  const digests = Object.fromEntries(input.tokenSets.filter((f) => touched.has(f.path)).map((f) => [f.path, digestText(f.content)]))
  return { ok: true, proposal: withId({ proposalVersion: "1", origin: { kind: "code", author: input.author }, baseline: { commit: input.commit, tokenSets: digests }, changes, surfaced: [], ...(input.intent ? { intent: input.intent } : {}) }) }
}

/**
 * Undo of a committed proposal, as a new code-originated proposal: every change reversed. Refused
 * unless the contracts still hold exactly what that proposal wrote.
 */
export function revertProposal(input: { proposal: Proposal; tokenSets: readonly TokenSetFile[]; commit: string; author: string }): { ok: true; proposal: Proposal } | { ok: false; errors: string[] } {
  const errors: string[] = []
  // shortcut: removing tokens isn't supported yet, so a change that added one can't be undone here; build it with token removal.
  if (input.proposal.changes.some((c) => c.before === null)) return { ok: false, errors: ["this change added a token, and removing tokens isn't supported yet"] }
  const tokens = new Map(input.tokenSets.flatMap((f) => (JSON.parse(f.content).tokens as Obj[]).map((t) => [t.id as string, t] as const)))
  const changes: Change[] = input.proposal.changes.map((c) => {
    const t = tokens.get(c.token)
    const current = c.select ? (t?.values as Obj[] | undefined)?.find((x) => JSON.stringify(Object.entries(x.select).sort()) === JSON.stringify(Object.entries(c.select!).sort()))?.value : t?.value
    if (JSON.stringify(current) !== JSON.stringify(c.after)) errors.push(`${slotKey(c)}: the contracts no longer hold this proposal's value`)
    return { token: c.token, tokenSet: c.tokenSet, ...(c.select ? { select: c.select } : {}), before: c.after, after: c.before }
  })
  if (errors.length) return { ok: false, errors }
  const touched = new Set(changes.map((c) => c.tokenSet))
  const digests = Object.fromEntries(input.tokenSets.filter((f) => touched.has(f.path)).map((f) => [f.path, digestText(f.content)]))
  return { ok: true, proposal: withId({ proposalVersion: "1", origin: { kind: "code", author: input.author }, baseline: { commit: input.commit, tokenSets: digests }, changes, surfaced: [] }) }
}
