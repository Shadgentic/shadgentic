// Figma → proposal (M2). Compares a Figma variable snapshot with the canonical contracts through
// the Figma library binding. Only an existing, bound, reversible variable whose literal value
// differs from a literal canonical slot becomes a change; an alias, an expression, a lossy
// mapping, a new or missing variable, or a type change is surfaced, never converted. Values in a
// canonical expression are compared with the committed baseline snapshot, so only what Figma
// changed since then is surfaced.

import type { AgreedValues, Snapshot, SnapshotValue, SnapshotVariable } from "@shadgentic/tokens"
import { newStepOf } from "./addition.ts"
import { scaleOf } from "./tailwind-adapter.ts"
import { breaksScaleRule, connectedToCode, digestText, NOT_CONNECTED, plural, SCALE_ONLY, scaleRoots, withId, type Change, type Json, type Proposal, type Surfaced } from "./proposal.ts"

type Obj = Record<string, any>

export interface TokenSetFile {
  /** Relative to the specification root, e.g. contracts/tokens/primitives.json. */
  path: string
  content: string
}

export interface FigmaDetectInput {
  snapshot: Snapshot
  /** The committed snapshot the contracts were last reconciled with (evidence/figma/variables.snapshot.json). */
  baseline: Snapshot
  binding: Obj
  tokenSets: readonly TokenSetFile[]
  commit: string
  /** The file identity check's verdict (see `fileIdentity`); detection refuses anything else. */
  file: string
  /** Component tokens that reach code (`connectedTokens`); none when omitted. */
  connected?: ReadonlySet<string>
}

/** A Figma literal as a canonical literal of the token's type; undefined when it cannot be represented. */
export function canonicalLiteral(raw: SnapshotValue, type: string): Json | undefined {
  if ("color" in raw && type === "color") return { literal: { color: { space: "srgb", components: [...raw.color.components], alpha: raw.color.alpha } } }
  if ("float" in raw) {
    if (type === "dimension") return { literal: { dimension: { value: raw.float, unit: "px" } } }
    if (type === "fontWeight") return { literal: { fontWeight: raw.float } }
    if (type === "number") return { literal: { number: raw.float } }
  }
  if ("string" in raw && type === "fontFamily") return { literal: { fontFamily: [raw.string] } }
  return undefined
}

// Key order is not meaning: a snapshot stored in Postgres (jsonb) comes back with its keys reordered.
const sortKeys = (_: string, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))) : v)
// Figma stores numbers (colour channels included) as 32-bit floats: values are compared as Figma holds them.
const asFigma = (k: string, v: unknown) => (typeof v === "number" ? Math.fround(v) : sortKeys(k, v))
const same = (a: unknown, b: unknown) => JSON.stringify(a, asFigma) === JSON.stringify(b, asFigma)
const key = (c: string, n: string) => `${c}::${n}`

/**
 * Whether a snapshot is of the file the binding describes: its file key and every bound variable's
 * library key must match. Matching collection and variable names never suffice.
 */
export function fileIdentity(snapshot: Snapshot, binding: Obj): { ok: true } | { ok: false; reason: string } {
  const fileKey = (snapshot.source as Obj)?.private?.fileKey
  if (!fileKey || fileKey !== binding.library?.private?.fileKey) return { ok: false, reason: "the snapshot's file is not the file of the Figma library binding" }
  const keys = new Map(snapshot.variables.map((v) => [key(v.collection, v.name), (v as Obj).private?.key as string | undefined]))
  // A variable added since registration (a new token) has no recorded key until it is registered again.
  const wrong = (binding.variables as Obj[]).filter((b) => b.private?.key && keys.has(key(b.collection, b.name)) && keys.get(key(b.collection, b.name)) !== b.private.key)
  return wrong.length ? { ok: false, reason: `${plural(wrong.length, "bound variable")} ${wrong.length === 1 ? "has" : "have"} a different library key (first: ${wrong[0]!.collection}/${wrong[0]!.name})` } : { ok: true }
}

export function detectFigmaChanges(input: FigmaDetectInput): Proposal {
  const { snapshot, baseline, binding } = input
  const tokens = new Map<string, { token: Obj; path: string }>()
  for (const f of input.tokenSets) for (const t of JSON.parse(f.content).tokens as Obj[]) tokens.set(t.id, { token: t, path: f.path })
  const roots = scaleRoots([...tokens.values()].map((x) => x.token))
  const connected = input.connected ?? new Set<string>()
  const byVariable = new Map((binding.variables as Obj[]).map((v) => [key(v.collection, v.name), v]))
  const tokenOf = (c: string, n: string) => byVariable.get(key(c, n))?.token as string | undefined
  const axisOf = new Map((binding.modes as Obj[]).map((m) => [m.collection as string, { axis: m.axis as string, value: Object.fromEntries(Object.entries(m.values as Record<string, string>).map(([v, title]) => [title, v])) }]))
  const before = new Map(baseline.variables.map((v) => [key(v.collection, v.name), v]))
  const changes: Change[] = []
  const surfaced: Surfaced[] = []
  const touched = new Set<string>()

  const slotOf = (token: Obj, v: SnapshotVariable, mode: string): { select?: Record<string, string>; definition: Obj } | undefined => {
    if (token.value) return { definition: token.value }
    const m = axisOf.get(v.collection)
    const value = m?.value[mode]
    const entry = value ? (token.values as Obj[] | undefined)?.find((x) => Object.keys(x.select).length === 1 && x.select[m!.axis] === value) : undefined
    return entry ? { select: entry.select, definition: entry.value } : undefined
  }

  for (const v of snapshot.variables) {
    const id = key(v.collection, v.name)
    const mapping = byVariable.get(id)
    const old = before.get(id)
    if (!mapping) {
      // A new step of a scale (Primitives/line-height/5xl beside line-height/4xl): the change adds its token.
      const id = newStepOf(v.collection, v.name, binding)
      const scale = id ? scaleOf(id) : undefined
      const family = scale && [...tokens.values()].find((x) => x.token.id.startsWith(`${scale.family}.`))
      const values = family ? Object.entries(v.values).map(([mode, raw]) => ({ mode, after: canonicalLiteral(raw, family.token.type) })) : []
      if (!id || !family || values.length !== 1 || !values[0]!.after) {
        const why = !id ? "Only a new step of a scale (a spacing step, a font size, a line height, a palette colour…), named like its other steps, can be added as a token." : values.length !== 1 ? "A new step has one value." : `A new step of this scale is a ${family ? family.token.type : "known"} value, not a reference.`
        surfaced.push({ kind: "new-variable", figma: { collection: v.collection, name: v.name }, detail: why })
        continue
      }
      changes.push({ token: id, tokenSet: family.path, before: null, after: values[0]!.after!, figma: { collection: v.collection, name: v.name, mode: values[0]!.mode } })
      touched.add(family.path)
      continue
    }
    const entry = tokens.get(mapping.token)
    if (!entry) {
      surfaced.push({ kind: "unsupported", token: mapping.token, figma: { collection: v.collection, name: v.name }, detail: "The bound token is not in the given token sets." })
      continue
    }
    if (old && old.resolvedType !== v.resolvedType) {
      surfaced.push({ kind: "type-change", token: mapping.token, figma: { collection: v.collection, name: v.name }, detail: `Figma type changed from ${old.resolvedType} to ${v.resolvedType}.` })
      continue
    }
    const reversible = mapping.reversibility === "reversible" && mapping.direction === "bidirectional" && mapping.fidelity === "exact"
    for (const [mode, raw] of Object.entries(v.values)) {
      const where = { collection: v.collection, name: v.name, mode }
      const slot = slotOf(entry.token, v, mode)
      const changedSinceBaseline = !old || !same(old.values[mode], raw)
      if (!slot) {
        if (changedSinceBaseline) surfaced.push({ kind: "unsupported", token: mapping.token, figma: where, detail: "No canonical definition slot corresponds to this Figma mode." })
        continue
      }
      const def = slot.definition
      const change = (after: Json) => {
        if (!connectedToCode(entry.token, connected)) return void surfaced.push({ kind: "unsupported", token: mapping.token, figma: where, detail: NOT_CONNECTED })
        if (breaksScaleRule(entry.token, after, roots)) return void surfaced.push({ kind: "unsupported", token: mapping.token, figma: where, detail: SCALE_ONLY })
        changes.push({ token: mapping.token, tokenSet: entry.path, ...(slot.select ? { select: slot.select } : {}), before: def as Json, after, figma: where })
        touched.add(entry.path)
      }
      // A reference in Figma: the token it points to, when that token is bound and of the same type.
      const referenced = (): { ok: true; token: string } | { ok: false; detail: string } => {
        if (!("alias" in raw)) return { ok: false, detail: "not a reference" }
        const target = tokenOf(raw.alias.collection, raw.alias.name)
        if (!target) return { ok: false, detail: `Figma references ${raw.alias.collection}/${raw.alias.name}, which is not bound to a token.` }
        const type = tokens.get(target)?.token.type
        if (type !== entry.token.type) return { ok: false, detail: `Figma references ${target}, a ${type ?? "missing"} token; this token is ${entry.token.type}.` }
        return { ok: true, token: target }
      }
      if (reversible && "literal" in def && !("alias" in raw)) {
        const after = canonicalLiteral(raw, entry.token.type)
        if (!after) surfaced.push({ kind: "type-change", token: mapping.token, figma: where, detail: `A Figma ${v.resolvedType} value cannot be a ${entry.token.type} literal.` })
        else if (!same(after, def)) change(after)
        continue
      }
      if (reversible && "alias" in def && "alias" in raw) {
        const r = referenced()
        if (!r.ok) surfaced.push({ kind: "alias-change", token: mapping.token, figma: where, detail: `${r.detail} The contract references ${def.alias}.` })
        else if (r.token !== def.alias) change({ alias: r.token })
        continue
      }
      if (!changedSinceBaseline) continue
      // Reference edits (M6): a reference given its own value, or a value replaced by a reference.
      // Explicit, reviewed changes; an expression is never replaced.
      if (reversible && "alias" in def && !("alias" in raw)) {
        const after = canonicalLiteral(raw, entry.token.type)
        if (after) change(after)
        else surfaced.push({ kind: "type-change", token: mapping.token, figma: where, detail: `A Figma ${v.resolvedType} value cannot be a ${entry.token.type} literal.` })
        continue
      }
      if (reversible && "literal" in def && "alias" in raw) {
        const r = referenced()
        if (r.ok) change({ alias: r.token })
        else surfaced.push({ kind: "structure", token: mapping.token, figma: where, detail: r.detail })
        continue
      }
      const kind = !reversible ? "lossy" : "expression"
      const detail = kind === "lossy" ? "The mapping is lossy (to the platform only); a Figma change cannot be applied to the contract." : "The contract defines this value as an expression; a Figma value is not converted into it."
      surfaced.push({ kind, token: mapping.token, figma: where, detail })
    }
  }
  const present = new Set(snapshot.variables.map((v) => key(v.collection, v.name)))
  for (const v of baseline.variables) if (!present.has(key(v.collection, v.name))) surfaced.push({ kind: "missing-variable", token: tokenOf(v.collection, v.name), figma: { collection: v.collection, name: v.name }, detail: "Deleted or renamed in Figma; removing tokens is not supported." })

  const digests = Object.fromEntries(input.tokenSets.filter((f) => touched.has(f.path)).map((f) => [f.path, digestText(f.content)]))
  return withId({ proposalVersion: "1", origin: { kind: "figma", file: input.file }, baseline: { commit: input.commit, tokenSets: digests }, changes, surfaced })
}

/** One Figma variable value to write for an approved change (applied by the plugin to a registered file). */
export interface FigmaUpdate {
  token: string
  collection: string
  name: string
  mode: string
  value: SnapshotValue
}

/** A canonical literal as the Figma value that represents it exactly; undefined when Figma cannot hold it. */
export function figmaValue(definition: Obj, type: string): SnapshotValue | undefined {
  const l = definition.literal as Obj | undefined
  if (!l) return undefined
  if (type === "color" && l.color?.space === "srgb") return { color: { components: [...l.color.components] as [number, number, number], alpha: l.color.alpha } }
  if (type === "dimension" && l.dimension?.unit === "px") return { float: l.dimension.value }
  if (type === "fontWeight") return { float: l.fontWeight }
  if (type === "number") return { float: l.number }
  if (type === "fontFamily" && Array.isArray(l.fontFamily) && l.fontFamily.length === 1) return { string: l.fontFamily[0] }
  return undefined
}

/**
 * The Figma writes that carry an approved proposal into Figma: every reversible variable bound to a
 * changed token, in the mode of the changed slot. `collections` gives each collection's modes (from
 * the baseline snapshot) for unaxed tokens.
 */
export function figmaUpdates(proposal: Proposal, binding: Obj, collections: readonly { name: string; modes: string[] }[], types: ReadonlyMap<string, string>): { updates: FigmaUpdate[]; surfaced: Surfaced[] } {
  const updates: FigmaUpdate[] = []
  const surfaced: Surfaced[] = []
  // An axis may give modes to several collections; each variable takes its own collection's titles.
  const modeTitle = new Map((binding.modes as Obj[]).map((m) => [`${m.axis}\u0000${m.collection}`, m.values as Record<string, string>]))
  const exact = (v: Obj) => v.reversibility === "reversible" && v.direction === "bidirectional" && v.fidelity === "exact"
  // A reference is written as an alias to the target token's variable.
  const aliasValue = (token: string): SnapshotValue | undefined => {
    const target = (binding.variables as Obj[]).find((v) => v.token === token && exact(v))
    return target ? { alias: { collection: target.collection as string, name: target.name as string } } : undefined
  }
  for (const c of proposal.changes) {
    const vars = (binding.variables as Obj[]).filter((v) => v.token === c.token)
    if (!vars.length) surfaced.push({ kind: "unsupported", token: c.token, detail: "No Figma variable is bound to this token." })
    for (const v of vars) {
      if (!exact(v)) {
        surfaced.push({ kind: "lossy", token: c.token, figma: { collection: v.collection, name: v.name }, detail: "The Figma mapping is not exact and reversible; not written." })
        continue
      }
      const axis = c.select ? Object.keys(c.select)[0]! : undefined
      const mode = axis ? modeTitle.get(`${axis}\u0000${v.collection}`)?.[c.select![axis]!] : collections.find((x) => x.name === v.collection)?.modes.length === 1 ? collections.find((x) => x.name === v.collection)!.modes[0] : undefined
      const value = "alias" in (c.after as Obj) ? aliasValue((c.after as Obj).alias as string) : figmaValue(c.after as Obj, types.get(c.token) ?? "")
      if (!mode || !value || (c.select && Object.keys(c.select).length !== 1)) {
        surfaced.push({ kind: "unsupported", token: c.token, figma: { collection: v.collection, name: v.name }, detail: !value ? ("alias" in (c.after as Obj) ? "The referenced token has no exact Figma variable." : "Figma cannot hold this value exactly.") : "No single Figma mode corresponds to the changed slot." })
        continue
      }
      updates.push({ token: c.token, collection: v.collection, name: v.name, mode, value })
    }
  }
  return { updates, surfaced }
}

/**
 * The agreed values after an approved proposal: each update recorded, and dropped again where it
 * equals the captured value (an undo leaves the file as it was). Sorted, so the text is stable.
 */
export function agreedAfter(agreed: AgreedValues, captured: { snapshot: Snapshot; sha256: string }, updates: readonly FigmaUpdate[], created?: { variables: readonly SnapshotVariable[]; evidence: string }): AgreedValues {
  const capturedVars = new Map([...captured.snapshot.variables, ...(agreed.added?.variables ?? [])].map((v) => [key(v.collection, v.name), v]))
  const values = new Map(agreed.values.map((a) => [`${key(a.collection, a.name)}\u0000${a.mode}`, a]))
  // A new token's variable joins the added ones, its values from the updates (withAgreedValues checks every mode has one).
  const fresh = (created?.variables ?? []).filter((v) => !capturedVars.has(key(v.collection, v.name))).map((v) => ({ ...v, values: { ...v.values } }))
  const freshOf = new Map(fresh.map((v) => [key(v.collection, v.name), v]))
  for (const u of updates) {
    const made = freshOf.get(key(u.collection, u.name))
    if (made) {
      made.values[u.mode] = u.value
      continue
    }
    const k = `${key(u.collection, u.name)}\u0000${u.mode}`
    if (same(capturedVars.get(key(u.collection, u.name))?.values[u.mode], u.value)) values.delete(k)
    else values.set(k, { collection: u.collection, name: u.name, mode: u.mode, value: u.value })
  }
  const sorted = [...values].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, v]) => v)
  const added = fresh.length ? { rawExportSha256: agreed.added?.rawExportSha256 ?? created!.evidence, variables: [...(agreed.added?.variables ?? []), ...fresh] } : agreed.added
  return { agreedVersion: 1, snapshotSha256: captured.sha256, values: sorted, ...(added ? { added } : {}), ...(agreed.columns ? { columns: agreed.columns } : {}) }
}

/** Whether a fresh snapshot shows every update exactly. */
export function verifyFigmaUpdates(snapshot: Snapshot, updates: readonly FigmaUpdate[]): string[] {
  const vars = new Map(snapshot.variables.map((v) => [key(v.collection, v.name), v]))
  return updates.flatMap((u) => {
    const got = vars.get(key(u.collection, u.name))?.values[u.mode]
    return same(got, u.value) ? [] : [`${u.collection}/${u.name} (${u.mode}): expected ${JSON.stringify(u.value)}, Figma has ${JSON.stringify(got ?? null)}`]
  })
}

const SNAPSHOT_LIMITS = { variables: 10_000, collections: 200, modes: 64, text: 512 } as const

/** Validates an untrusted Figma snapshot (from the plugin): the shape detection reads, and sizes. Never throws. */
export function parseSnapshot(input: unknown): { ok: true; snapshot: Snapshot } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const isObj = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x)
  const str = (x: unknown) => typeof x === "string" && x.length > 0 && x.length <= SNAPSHOT_LIMITS.text
  const fin = (x: unknown) => typeof x === "number" && Number.isFinite(x)
  if (!isObj(input) || input.snapshotVersion !== 2) return { ok: false, errors: ["not a version 2 Figma variable snapshot"] }
  if (!str(input.source?.private?.fileKey)) errors.push("source.private.fileKey is required")
  const cols = input.collections
  if (!Array.isArray(cols) || cols.length > SNAPSHOT_LIMITS.collections) errors.push("collections must be an array")
  else for (const c of cols) if (!isObj(c) || !str(c.name) || !Array.isArray(c.modes) || c.modes.length > SNAPSHOT_LIMITS.modes || !c.modes.every(str)) errors.push("a collection is malformed")
  const vars = input.variables
  if (!Array.isArray(vars) || vars.length > SNAPSHOT_LIMITS.variables) errors.push(`variables must be an array of at most ${SNAPSHOT_LIMITS.variables}`)
  else
    for (const v of vars) {
      if (!isObj(v) || !str(v.collection) || !str(v.name) || !["COLOR", "FLOAT", "STRING"].includes(v.resolvedType) || !isObj(v.values) || (v.private !== undefined && !str(v.private?.key))) {
        errors.push(`variable ${String(v?.collection)}/${String(v?.name)} is malformed`)
        continue
      }
      for (const [mode, x] of Object.entries(v.values as Obj)) {
        const ok =
          str(mode) &&
          isObj(x) &&
          Object.keys(x).length === 1 &&
          ((isObj(x.alias) && str(x.alias.collection) && str(x.alias.name)) ||
            (isObj(x.color) && Array.isArray(x.color.components) && x.color.components.length === 3 && x.color.components.every(fin) && fin(x.color.alpha)) ||
            fin(x.float) ||
            (typeof x.string === "string" && x.string.length <= SNAPSHOT_LIMITS.text))
        if (!ok) errors.push(`variable ${v.collection}/${v.name} has a malformed value in mode ${String(mode).slice(0, 40)}`)
      }
      if (errors.length > 20) break
    }
  return errors.length ? { ok: false, errors: errors.slice(0, 20) } : { ok: true, snapshot: input as unknown as Snapshot }
}

/** File identity against a human-registered copy: the same file key and the library keys recorded at registration. */
export function registeredIdentity(snapshot: Snapshot, registration: { fileKey: string; keys: Record<string, string> }): { ok: true } | { ok: false; reason: string } {
  if ((snapshot.source as Obj)?.private?.fileKey !== registration.fileKey) return { ok: false, reason: "the snapshot is not of the registered file" }
  const wrong = snapshot.variables.filter((v) => key(v.collection, v.name) in registration.keys && registration.keys[key(v.collection, v.name)] !== (v as Obj).private?.key)
  return wrong.length ? { ok: false, reason: `${plural(wrong.length, "variable")} ${wrong.length === 1 ? "differs" : "differ"} from the registered library keys` } : { ok: true }
}

/** File readiness: the same collections with the same modes, in order, as the baseline the binding was made from. */
/**
 * What a file needs to match the recorded Figma state exactly ("bring up to date"): the variables it
 * lacks, to create, and every value that differs or is missing, as the recorded state holds it (a
 * literal, or an alias by collection and name). Variables the recorded state doesn't have, in its own
 * collections, are to remove: a copy of a newer library has variables the company's design system doesn't
 * have yet. Other collections are the file's own and stay as they are.
 */
export function catchUp(snapshot: Snapshot, baseline: Snapshot): { create: { collection: string; name: string; resolvedType: string }[]; updates: Omit<FigmaUpdate, "token">[]; remove: { collection: string; name: string }[] } {
  const have = new Map(snapshot.variables.map((v) => [key(v.collection, v.name), v]))
  const create: { collection: string; name: string; resolvedType: string }[] = []
  const updates: Omit<FigmaUpdate, "token">[] = []
  for (const want of baseline.variables) {
    const got = have.get(key(want.collection, want.name))
    if (!got) create.push({ collection: want.collection, name: want.name, resolvedType: want.resolvedType })
    for (const [mode, value] of Object.entries(want.values)) {
      if (value !== undefined && !same(got?.values[mode], value)) updates.push({ collection: want.collection, name: want.name, mode, value })
    }
  }
  const wanted = new Set(baseline.variables.map((v) => key(v.collection, v.name)))
  const own = new Set(baseline.collections.map((c) => c.name))
  const remove = snapshot.variables.filter((v) => own.has(v.collection) && !wanted.has(key(v.collection, v.name))).map((v) => ({ collection: v.collection, name: v.name }))
  return { create, updates: targetsFirst(updates), remove }
}

/**
 * Updates ordered so a variable's new value is written before the values that point at it. Figma
 * refuses an alias that closes a loop with a value not yet rewritten: in a copy of the library,
 * color/surface/page points at background, so background can point at color/surface/page only once
 * color/surface/page holds its own value. The plugin keeps this order within its own (older plugins too).
 */
function targetsFirst(updates: Omit<FigmaUpdate, "token">[]) {
  const byVariable = new Map<string, Omit<FigmaUpdate, "token">[]>()
  for (const u of updates) byVariable.set(key(u.collection, u.name), [...(byVariable.get(key(u.collection, u.name)) ?? []), u])
  const ordered: Omit<FigmaUpdate, "token">[] = []
  const placed = new Set<string>()
  const visiting = new Set<string>()
  const place = (k: string) => {
    if (placed.has(k) || visiting.has(k)) return
    visiting.add(k)
    for (const u of byVariable.get(k)!) {
      const target = u.value && typeof u.value === "object" && "alias" in u.value ? u.value.alias : undefined
      if (target && byVariable.has(key(target.collection, target.name))) place(key(target.collection, target.name))
    }
    placed.add(k)
    ordered.push(...byVariable.get(k)!)
  }
  for (const k of byVariable.keys()) place(k)
  return ordered
}

/** Collections earlier releases of the library had, which Shadgentic removes from a company's file (1.5's Shadgentic – Semantic: its colours moved into Mode in 1.6). */
export const RETIRED_COLLECTIONS = ["Shadgentic – Semantic"] as const

/**
 * What turns a copy of the library into a company file (the readable layer, one column per option):
 * the collections it lacks, to create with their modes, and the columns the recorded state no longer
 * has, to remove. Undefined when that isn't enough, because a kept column is missing or out of order.
 */

export function setUp(snapshot: Snapshot, baseline: Snapshot): { collections: { name: string; modes: string[] }[]; removeModes: { collection: string; modes: string[] }[]; removeCollections: string[] } | undefined {
  const have = new Map(snapshot.collections.map((c) => [c.name, c.modes]))
  const collections: { name: string; modes: string[] }[] = []
  const removeModes: { collection: string; modes: string[] }[] = []
  for (const want of baseline.collections) {
    const modes = have.get(want.name)
    if (!modes) {
      collections.push({ name: want.name, modes: [...want.modes] })
      continue
    }
    if (modes.filter((m) => want.modes.includes(m)).join("|") !== want.modes.join("|")) return undefined
    const extra = modes.filter((m) => !want.modes.includes(m))
    if (extra.length) removeModes.push({ collection: want.name, modes: extra })
  }
  // A collection an earlier release had and the company's file no longer does goes, once nothing points at it.
  const removeCollections = RETIRED_COLLECTIONS.filter((name) => have.has(name) && !baseline.collections.some((c) => c.name === name))
  return { collections, removeModes, removeCollections }
}

export function readiness(snapshot: Snapshot, baseline: Snapshot): string[] {
  const want = new Map(baseline.collections.map((c) => [c.name, c.modes.join("|")]))
  const have = new Map(snapshot.collections.map((c) => [c.name, c.modes.join("|")]))
  const problems: string[] = []
  for (const [name, modes] of want) {
    if (!have.has(name)) problems.push(`collection ${name} is missing`)
    else if (have.get(name) !== modes) problems.push(`collection ${name} has modes ${have.get(name)!.split("|").join(", ")}, expected ${modes.split("|").join(", ")}`)
  }
  return problems
}
