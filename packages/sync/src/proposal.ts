// Token change proposals (acceleration plan, M2). A proposal is data: the exact definition slots it
// changes (each with the definition it replaces), what it could not represent (surfaced, never
// converted), and the canonical baseline it was computed against. Proposals arriving from outside
// (the Figma plugin, a file) are untrusted: `parseProposal` is the only way in.

import { canonicalize, sha256Hex, type JsonValue } from "@shadgentic/contracts"

export type Json = JsonValue

/** One definition slot of one token: the unaxed `value`, or the `values[]` entry with this selection. */
export interface Change {
  token: string
  /** Token-set document path relative to the specification root, e.g. contracts/tokens/primitives.json. */
  tokenSet: string
  /** Axis selection of the slot; absent for an unaxed token. */
  select?: Record<string, string>
  /** null: the change adds the token (a new step of a scale, addition.ts). */
  before: Json
  after: Json
  /** Where the change was observed (Figma origin only). */
  figma?: { collection: string; name: string; mode: string }
}

export type SurfacedKind = "alias-change" | "expression" | "lossy" | "structure" | "type-change" | "new-variable" | "missing-variable" | "unsupported"

/** Something observed that the proposal does not change, with the reason. */
export interface Surfaced {
  kind: SurfacedKind
  token?: string
  figma?: { collection: string; name: string; mode?: string }
  detail: string
}

export interface Proposal {
  proposalVersion: "1"
  /** sha256 over the rest of the proposal (canonical JSON): identical content, identical id. */
  id: string
  origin: { kind: "figma"; file: string } | { kind: "code"; author: string }
  /** The canonical revision the proposal was computed against: a commit and the digest of every token set it touches. */
  baseline: { commit: string; tokenSets: Record<string, string> }
  changes: Change[]
  surfaced: Surfaced[]
  /** What the person proposing wants and why, in their words: one purpose per proposal. Part of the id. */
  intent?: Intent
}

export interface Intent {
  title: string
  why: string
}

export const INTENT_LIMITS = { title: 120, why: 2000 }

/** A title and reason as people type them: trimmed, required, within the limits; otherwise why not. */
export function intentOf(input: unknown): { ok: true; intent: Intent } | { ok: false; reason: string } {
  const o = (input ?? {}) as Record<string, unknown>
  // A title is one line (it becomes the pull request's title).
  const title = typeof o.title === "string" ? o.title.replace(/\s+/g, " ").trim() : ""
  const why = typeof o.why === "string" ? o.why.trim() : ""
  if (!title || !why) return { ok: false, reason: "Give your proposal a title and say why you're proposing it." }
  if (title.length > INTENT_LIMITS.title || why.length > INTENT_LIMITS.why) return { ok: false, reason: `Keep the title under ${INTENT_LIMITS.title} characters and the reason under ${INTENT_LIMITS.why}.` }
  return { ok: true, intent: { title, why } }
}

/**
 * A component token reaches code only once its components read it (M8 prerequisite, component by
 * component): the code binding maps it to a governed CSS variable, and every component that binds it
 * reads its tokens, that is, all the component tokens that component binds are mapped (their
 * utilities replace its fixed classes). Until then a change to one cannot be carried into code
 * (staged decision, M6): a token two components share is connected only when both read it.
 */
export const NOT_CONNECTED = "A component using this token doesn't read its tokens yet; this change can't be made here."
export function connectedTokens(documents: readonly { path: string; content: string }[]): ReadonlySet<string> {
  const parsed = (prefix: string) => documents.filter((d) => d.path.startsWith(prefix)).map((d) => JSON.parse(d.content) as { [k: string]: any })
  const mapped = new Set(parsed("bindings/code/").flatMap((b) => ((b.tokens ?? []) as { token: string; transform?: { name?: string } }[]).filter((m) => m.transform?.name === "css-variable").map((m) => m.token)))
  const tier = new Set(parsed("contracts/tokens/").flatMap((s) => (s.tokens as { id: string; tier: string }[]).filter((t) => t.tier === "component").map((t) => t.id)))
  const readers = new Map<string, boolean[]>()
  for (const c of parsed("contracts/components/")) {
    const bound = [...new Set(((c.tokenBindings ?? []) as { token?: string }[]).flatMap((b) => (b.token && tier.has(b.token) ? [b.token] : [])))]
    const reads = bound.every((t) => mapped.has(t))
    for (const t of bound) readers.set(t, [...(readers.get(t) ?? []), reads])
  }
  return new Set([...mapped].filter((t) => (readers.get(t) ?? []).every(Boolean)))
}
export const connectedToCode = (token: { id?: unknown; tier?: unknown }, connected: ReadonlySet<string>) => token.tier !== "component" || connected.has(token.id as string)

/**
 * No arbitrary values (decided 2026-12-11): above the base scale, a token (colors included) only
 * follows another token; a new value is added to its scale first, then referenced. A scale's own root
 * (a token others are derived from, such as radius.lg behind the radius steps) keeps its value.
 */
export const SCALE_ONLY = "Only scale tokens have a value of their own; this token can only follow a scale token. Add the value to its scale first."
/** Tokens other tokens are derived from (expression `ref`s): the roots of derived scales. */
export function scaleRoots(tokens: Iterable<{ value?: unknown; values?: { value: unknown }[] }>): Set<string> {
  const out = new Set<string>()
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) x.forEach(walk)
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) k === "ref" && typeof v === "string" ? out.add(v) : walk(v)
  }
  for (const t of tokens) walk(t.value ?? t.values?.map((v) => v.value))
  return out
}
export const takesValue = (token: { id?: unknown; tier?: unknown; type?: unknown }, roots: ReadonlySet<string>) => token.tier === "primitive" || roots.has(token.id as string)
/** Whether a change gives a token a value it may not have. */
export const breaksScaleRule = (token: { id?: unknown; tier?: unknown; type?: unknown }, after: unknown, roots: ReadonlySet<string>) =>
  !!after && typeof after === "object" && "literal" in after && !takesValue(token, roots)

export const LIMITS = { changes: 2000, surfaced: 5000, bytes: 2 * 1024 * 1024, text: 2048 } as const

export const digestText = (text: string) => `sha256:${sha256Hex(new TextEncoder().encode(text))}`

export function proposalId(p: Omit<Proposal, "id">): string {
  return digestText(canonicalize(p as unknown as JsonValue))
}

export function withId(p: Omit<Proposal, "id">): Proposal {
  return { ...p, id: proposalId(p) }
}

const ID = /^sg\.token\.[a-z0-9]+(?:[.-][a-z0-9]+)*$/
const PATH = /^contracts\/tokens\/[a-z0-9-]+\.json$/
const SHA = /^sha256:[0-9a-f]{64}$/
const COMMIT = /^[0-9a-f]{40}$/
const KINDS: ReadonlySet<string> = new Set(["alias-change", "expression", "lossy", "structure", "type-change", "new-variable", "missing-variable", "unsupported"])

/** Validates an untrusted proposal: shape, sizes, identifiers and its id. Never throws. */
export function parseProposal(input: unknown, raw?: string): { ok: true; proposal: Proposal } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const fail = (e: string) => ({ ok: false as const, errors: [...errors, e] })
  if (raw !== undefined && raw.length > LIMITS.bytes) return fail(`proposal exceeds ${LIMITS.bytes} bytes`)
  const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x)
  const text = (x: unknown, what: string) => {
    if (typeof x !== "string" || !x.length || x.length > LIMITS.text) errors.push(`${what} must be a non-empty string of at most ${LIMITS.text} characters`)
  }
  const keys = (o: Record<string, unknown>, allowed: string[], what: string) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) errors.push(`${what}: unknown field "${k}"`)
  }
  if (!isObj(input)) return fail("proposal must be an object")
  keys(input, ["proposalVersion", "id", "origin", "baseline", "changes", "surfaced", "intent"], "proposal")
  if (input.intent !== undefined) {
    if (!isObj(input.intent)) errors.push("intent must be an object")
    else {
      keys(input.intent, ["title", "why"], "intent")
      const i = intentOf(input.intent)
      if (!i.ok || i.intent.title !== input.intent.title || i.intent.why !== input.intent.why) errors.push("intent needs a trimmed title and reason within the limits")
    }
  }
  if (input.proposalVersion !== "1") errors.push('proposalVersion must be "1"')
  const origin = input.origin
  if (!isObj(origin) || (origin.kind !== "figma" && origin.kind !== "code")) errors.push("origin must be a figma or code origin")
  else {
    keys(origin, ["kind", origin.kind === "figma" ? "file" : "author"], "origin")
    text(origin.kind === "figma" ? origin.file : origin.author, "origin")
  }
  const baseline = input.baseline
  if (!isObj(baseline) || typeof baseline.commit !== "string" || !COMMIT.test(baseline.commit) || !isObj(baseline.tokenSets)) errors.push("baseline must name a 40-hex commit and token-set digests")
  else {
    keys(baseline, ["commit", "tokenSets"], "baseline")
    for (const [p, d] of Object.entries(baseline.tokenSets)) if (!PATH.test(p) || typeof d !== "string" || !SHA.test(d)) errors.push(`baseline token set ${p.slice(0, 80)} is malformed`)
  }
  const changes = input.changes
  if (!Array.isArray(changes) || changes.length > LIMITS.changes) errors.push(`changes must be an array of at most ${LIMITS.changes}`)
  else
    changes.forEach((c, i) => {
      if (!isObj(c)) return errors.push(`changes[${i}] must be an object`)
      keys(c, ["token", "tokenSet", "select", "before", "after", "figma"], `changes[${i}]`)
      if (typeof c.token !== "string" || !ID.test(c.token)) errors.push(`changes[${i}].token is not a token id`)
      if (typeof c.tokenSet !== "string" || !PATH.test(c.tokenSet)) errors.push(`changes[${i}].tokenSet is not a token-set path`)
      else if (isObj(baseline) && isObj(baseline.tokenSets) && !(c.tokenSet in baseline.tokenSets)) errors.push(`changes[${i}].tokenSet has no baseline digest`)
      if (c.select !== undefined && (!isObj(c.select) || Object.values(c.select).some((v) => typeof v !== "string"))) errors.push(`changes[${i}].select must map axes to values`)
      // A null before adds the token (addition.ts).
      if ((c.before !== null && !isObj(c.before)) || !isObj(c.after)) errors.push(`changes[${i}] must have before and after definitions`)
    })
  const surfaced = input.surfaced
  if (!Array.isArray(surfaced) || surfaced.length > LIMITS.surfaced) errors.push(`surfaced must be an array of at most ${LIMITS.surfaced}`)
  else surfaced.forEach((s, i) => (isObj(s) && KINDS.has(s.kind as string) ? text(s.detail, `surfaced[${i}].detail`) : errors.push(`surfaced[${i}] has an unknown kind`)))
  if (errors.length) return { ok: false, errors }
  const { id, ...rest } = input as unknown as Proposal
  if (id !== proposalId(rest)) return fail("id does not match the proposal content")
  return { ok: true, proposal: input as unknown as Proposal }
}

/** "1 value", "3 values": a count with its word, singular or plural, for the sentences people read. */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
