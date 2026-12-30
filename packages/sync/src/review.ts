// Proposal review (M2): what Studio shows before a human approves. Applies the proposal to a copy
// of the specification, validates the result with the canonical validation pipeline, resolves every
// changed token before and after in the canonical configuration's light and dark modes, and
// collects the affected tokens, component bindings and platform mappings. Pure: nothing is written.

import { buildModel, consumersFrom, createResolver, impactOf, resolveConfiguration, serializeResolved, type TokenModel } from "@shadgentic/tokens"
import { runValidation, type InputDocument } from "@shadgentic/validation"
import { addBindings, isNew, newStepContext, type NewStep } from "./addition.ts"
import { applyProposal, slotKey } from "./apply.ts"
import { SPECIFICATION_FILES } from "./specification.ts"
import { breaksScaleRule, connectedToCode, connectedTokens, NOT_CONNECTED, SCALE_ONLY, scaleRoots, type Json, type Proposal, type Surfaced } from "./proposal.ts"

type Obj = Record<string, any>
export const CANONICAL = "sg.config.canonical"
export const COLOR_MODE = "sg.config.axis.color-mode"
export const MODES = { light: "sg.config.color-mode.light", dark: "sg.config.color-mode.dark" } as const

export interface ReviewedChange {
  slot: string
  token: string
  select?: Record<string, string>
  before: Json
  after: Json
  resolved: Record<keyof typeof MODES, { before: Json; after: Json }>
  /** A new token: its scale's steps around it and the variables it gets. */
  scale?: NewStep
}

export interface Review {
  ok: boolean
  stale: string[]
  conflicts: string[]
  /** Validation errors of the specification with the proposal applied. */
  validation: string[]
  changes: ReviewedChange[]
  impact: { tokens: string[]; components: string[]; platformMappings: { binding: string; platformName: string; token: string }[] }
  surfaced: Surfaced[]
  /** The specification documents with the proposal applied (only when ok). */
  applied?: InputDocument[]
}

const parse = (docs: readonly InputDocument[], prefix: string) => docs.filter((d) => d.path.startsWith(prefix)).map((d) => JSON.parse(d.content) as Obj)

export function canonicalResolvers(model: TokenModel) {
  return Object.fromEntries(
    (Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => {
      const c = resolveConfiguration(model, CANONICAL, { [COLOR_MODE]: MODES[m] })
      return [m, c.ok ? createResolver(model, c.selection) : undefined]
    }),
  ) as Record<keyof typeof MODES, ReturnType<typeof createResolver> | undefined>
}

export function modelOf(docs: readonly InputDocument[]): TokenModel {
  return buildModel(parse(docs, "contracts/configurations/") as never, parse(docs, "contracts/tokens/") as never)
}

/** `documents`: every specification document (contracts and bindings), paths relative to the specification root. */
export function reviewProposal(documents: readonly InputDocument[], proposal: Proposal): Review {
  const empty = { tokens: [], components: [], platformMappings: [] }
  const applied = applyProposal(documents.filter((d) => d.path.startsWith("contracts/tokens/")), proposal)
  if (!applied.ok) return { ok: false, stale: applied.stale, conflicts: applied.conflicts, validation: [], changes: [], impact: empty, surfaced: proposal.surfaced }
  const replaced = new Map(applied.files.map((f) => [f.path, f.content]))
  // New tokens get their Figma and CSS variables in the bindings.
  const bound = addBindings(
    documents.map((d) => (replaced.has(d.path) ? { path: d.path, content: replaced.get(d.path)! } : d)),
    proposal.changes,
  )
  const after = bound.documents
  const run = runValidation([...after])
  const tokenById = new Map(parse(after, "contracts/tokens/").flatMap((d) => (d.tokens as Obj[]).map((t) => [t.id as string, t] as const)))
  const roots = scaleRoots(parse(documents, "contracts/tokens/").flatMap((d) => d.tokens as Obj[]))
  const connected = connectedTokens(documents)
  const validation = [
    ...bound.problems,
    ...run.report.diagnostics.filter((d) => d.severity === "error").map((d) => `${d.code} ${d.path}#${d.pointer} ${d.message}`),
    // Proposals from outside (a file, an older Studio) can still name one: never approvable.
    ...[...new Set(proposal.changes.map((c) => c.token))].filter((id) => !connectedToCode(tokenById.get(id) ?? {}, connected)).map((id) => `${id}: ${NOT_CONNECTED}`),
    ...[...new Set(proposal.changes.filter((c) => breaksScaleRule(tokenById.get(c.token) ?? {}, c.after, roots)).map((c) => c.token))].map((id) => `${id}: ${SCALE_ONLY}`),
  ]

  const resolvers = { before: canonicalResolvers(modelOf(documents)), after: canonicalResolvers(modelOf(after)) }
  const value = (r: ReturnType<typeof createResolver> | undefined, id: string): Json => {
    const x = r?.resolve(id)
    return x?.status === "resolved" ? (serializeResolved(x.value) as Json) : null
  }
  // Read only for a request that adds tokens: the binding is megabytes.
  const figmaDoc = proposal.changes.some(isNew) ? after.find((d) => d.path === SPECIFICATION_FILES.figmaBinding) : undefined
  const figmaBinding = figmaDoc ? (JSON.parse(figmaDoc.content) as Obj) : {}
  const changes: ReviewedChange[] = proposal.changes.map((c) => ({
    slot: slotKey(c),
    token: c.token,
    ...(c.select ? { select: c.select } : {}),
    before: c.before,
    after: c.after,
    resolved: {
      light: { before: value(resolvers.before.light, c.token), after: value(resolvers.after.light, c.token) },
      dark: { before: value(resolvers.before.dark, c.token), after: value(resolvers.after.dark, c.token) },
    },
    ...(isNew(c) ? { scale: newStepContext(c.token, tokenById.keys(), figmaBinding, (id) => value(resolvers.after.light, id)) } : {}),
  }))

  const model = modelOf(after)
  const consumers = consumersFrom(parse(after, "contracts/components/") as never, parse(after, "bindings/") as never)
  const tokens = new Set<string>()
  const components = new Set<string>()
  const platform = new Map<string, { binding: string; platformName: string; token: string }>()
  for (const id of new Set(proposal.changes.map((c) => c.token))) {
    const i = impactOf(model, id, consumers)
    i.tokens.forEach((t) => tokens.add(t))
    i.componentBindings.forEach((b) => components.add(b.component))
    i.platformMappings.forEach((p) => platform.set(`${p.binding} ${p.platformName}`, p))
  }
  const sorted = <T,>(xs: Iterable<T>) => [...xs].sort()
  return {
    ok: validation.length === 0,
    stale: [],
    conflicts: [],
    validation,
    changes,
    impact: { tokens: sorted(tokens), components: sorted(components), platformMappings: [...platform.values()].sort((a, b) => (`${a.binding} ${a.platformName}` < `${b.binding} ${b.platformName}` ? -1 : 1)) },
    surfaced: proposal.surfaced,
    ...(validation.length === 0 ? { applied: after } : {}),
  }
}
