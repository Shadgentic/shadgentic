// The component–binding evidence registry (docs/specs/evidence-registry.md). Each registration is
// one evidence adapter: the canonical component and platform binding it compares, the files that
// define them, its cache entry kind, the inputs its key adds and the engine run. The registry is
// declarative and pure; the provider below owns source loading, the evidence cache and timings,
// and prepares only the pairs it is asked for. The parity cores never touch the file system.

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { buildModel, dependencyGraph, PARITY_TOLERANCES } from "@shadgentic/tokens"
import { evidenceCache, sha256, type EvidenceCacheOptions, type Manifest } from "../evidence-cache.ts"

export type Platform = "code" | "figma"

export interface ParityTimings {
  binding: string
  hit: boolean
  reason?: string
  dependencyMs: number
  keyMs: number
  readMs: number
  verifyMs: number
  parseMs: number
  evaluateMs: number
  writeMs: number
}

/** One component–binding pair with an evidence engine. */
export interface EvidenceAdapter {
  component: string
  binding: string
  platform: Platform
  /** Specification-relative files that must define `component` and `binding`. */
  files: { component: string; binding: string }
  /** Cache entry kind, unique across the registry. */
  kind: string
  /** Key manifest fields beyond the common ones (component, configuration, binding, engine, vocabulary, tolerances, runtime). */
  key(ctx: EvidenceContext, timings: ParityTimings): Manifest
  /** Payload schema of a cached entry. */
  isPayload(x: unknown): x is Record<string, unknown>
  /** Raw evidence from the engine. */
  evaluate(ctx: EvidenceContext): Promise<Record<string, unknown>> | Record<string, unknown>
  /** Fields recomputed on every run, never cached. */
  live?(ctx: EvidenceContext): Record<string, unknown>
}

export interface EvidenceRegistry {
  readonly adapters: readonly EvidenceAdapter[]
  get(component: string, binding: string): EvidenceAdapter | undefined
}

const pairKey = (component: string, binding: string) => `${component}\u0000${binding}`

/** Validates and indexes registrations. Duplicate pairs, duplicate kinds and malformed identities fail. */
export function evidenceRegistry(adapters: readonly EvidenceAdapter[]): EvidenceRegistry {
  const byPair = new Map<string, EvidenceAdapter>()
  const kinds = new Set<string>()
  const errors: string[] = []
  for (const a of adapters) {
    if (!/^sg\.component\.[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(a.component)) errors.push(`invalid component identity "${a.component}"`)
    if (!new RegExp(`^sg\\.binding\\.${a.platform}\\.[a-z0-9-]+$`).test(a.binding)) errors.push(`invalid ${a.platform} binding identity "${a.binding}"`)
    const k = pairKey(a.component, a.binding)
    if (byPair.has(k)) errors.push(`conflicting registrations for ${a.component} and ${a.binding}`)
    if (kinds.has(a.kind)) errors.push(`duplicate evidence kind "${a.kind}"`)
    byPair.set(k, a)
    kinds.add(a.kind)
  }
  if (errors.length) throw new Error(`Invalid evidence registry: ${errors.join("; ")}.`)
  return { adapters, get: (component, binding) => byPair.get(pairKey(component, binding)) }
}

// ---------------------------------------------------------------------------------------------
// Key manifests (docs/specs/evidence-cache.md). Every input that can change a raw observation is
// listed; document governance fields (status, license, provenance) are excluded because no engine
// reads them; deviation status and approvals inside bindings stay included.

/** Engine sources: every source file of the packages the parity engines execute, the registry and its adapters included. */
const ENGINE_SOURCES = ["packages/specification/src", "packages/tokens/src", "packages/upstream/src", "packages/contracts/src", "packages/validation/src"]
const CONFIGURATION = "contracts/configurations/shadgentic.json"

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)])).sort()

/**
 * A document without governance fields, hashed. Serialization follows the file's own key order,
 * so reformatting a file invalidates conservatively, never the reverse.
 */
function technicalDigest(doc: Record<string, any>): string {
  const { status: _s, license: _l, provenance: _p, ...rest } = doc
  if (Array.isArray(rest.tokens)) rest.tokens = rest.tokens.map(({ license: _tl, provenance: _tp, ...t }: Record<string, unknown>) => t)
  return sha256(JSON.stringify(rest))
}

/**
 * Token sets a component depends on: those holding the transitive, all-variant closure of its
 * bound tokens. Undefined when any token in the closure is unknown (dependency information is
 * incomplete), in which case callers use every token set.
 */
export function tokenSetClosure(component: Record<string, any>, configuration: Record<string, any>, tokenSets: Record<string, any>[]): string[] | undefined {
  const model = buildModel([configuration as never], tokenSets as never)
  const graph = dependencyGraph(model)
  const closure = new Set<string>()
  const visit = (id: string) => {
    if (closure.has(id)) return
    closure.add(id)
    for (const d of graph.get(id) ?? []) visit(d)
  }
  for (const b of (component.tokenBindings ?? []) as { token?: string }[]) if (b.token) visit(b.token)
  if (![...closure].every((id) => model.tokens.has(id))) return undefined
  return tokenSets.filter((s) => (s.tokens as { id: string }[]).some((tk) => closure.has(tk.id))).map((s) => s.id as string)
}

/** Parsed and hashed specification inputs, read lazily and once per provider. */
export interface EvidenceContext {
  /** The specification package and the repository root. */
  readonly root: string
  readonly repo: string
  /** A specification-relative JSON document, parsed once per provider and deeply frozen. */
  json(path: string): Record<string, any>
  /** sha256 of a repository-relative file. */
  file(path: string): string
  /** Digest of a parsed document without its governance fields. */
  digest(doc: Record<string, any>): string
  /** A value computed once per provider (shared by the adapters of one component). */
  once<T>(key: string, compute: () => T): T
  readonly configuration: Record<string, any>
  readonly tokenSets: Record<string, any>[]
  /** The `tokenSets` key field: the component's token-set closure, or every set. */
  tokenSetsKey(componentFile: string, granularity: "token-set-closure" | "all-token-sets", timings?: ParityTimings): Manifest
}

/** Freezes a parsed document and everything in it, so documents shared within a provider cannot be changed. */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const v of Object.values(value)) deepFreeze(v)
  }
  return value
}

/**
 * The inputs of one provider. Each specification document is parsed once and shared, frozen, by
 * the keys and by every component's engines; the parsed documents live only as long as the
 * provider (one invocation), so a new provider always reads the current files.
 */
export function evidenceContext(root: string): EvidenceContext {
  const repo = join(root, "../..")
  const parsed = new Map<string, Record<string, any>>()
  const memo = new Map<string, unknown>()
  const digests = new Map<unknown, string>()
  const once = <T>(key: string, compute: () => T): T => {
    if (!memo.has(key)) memo.set(key, compute())
    return memo.get(key) as T
  }
  const json = (path: string) => {
    let d = parsed.get(path)
    if (!d) parsed.set(path, (d = deepFreeze(JSON.parse(readFileSync(join(root, path), "utf8")))))
    return d!
  }
  const ctx: EvidenceContext = {
    root,
    repo,
    json,
    file: (path) => once(`file:${path}`, () => sha256(readFileSync(join(repo, path)))),
    digest(doc) {
      let d = digests.get(doc)
      if (!d) digests.set(doc, (d = technicalDigest(doc)))
      return d
    },
    once,
    get configuration() {
      return json(CONFIGURATION)
    },
    get tokenSets() {
      return once("tokenSets", () => readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)))
    },
    tokenSetsKey(componentFile, granularity, timings) {
      // Unknown tokens leave the closure undefined: every set is used.
      const closure = granularity === "token-set-closure" ? once(`closure:${componentFile}`, () => {
        const at = performance.now()
        const sets = tokenSetClosure(json(componentFile), ctx.configuration, ctx.tokenSets)
        return { sets, ms: performance.now() - at }
      }) : undefined
      if (closure && timings) timings.dependencyMs = closure.ms
      const sets = closure?.sets ? ctx.tokenSets.filter((s) => closure.sets!.includes(s.id)) : ctx.tokenSets
      return { granularity: closure?.sets ? "token-set-closure" : "all-token-sets", sets: sets.map((s) => ({ id: s.id, digest: ctx.digest(s) })) }
    },
  }
  return ctx
}

/** Identity checks: the registered files define the registered component and binding, and the binding maps the component. */
function checkIdentity(a: EvidenceAdapter, ctx: EvidenceContext) {
  const component = ctx.json(a.files.component)
  const binding = ctx.json(a.files.binding)
  const errors: string[] = []
  if (component.id !== a.component) errors.push(`${a.files.component} defines "${component.id}", not ${a.component}`)
  if (binding.id !== a.binding) errors.push(`${a.files.binding} defines "${binding.id}", not ${a.binding}`)
  if (binding.kind !== `binding.${a.platform}`) errors.push(`${a.files.binding} is a "${binding.kind}" document, not a ${a.platform} binding`)
  if (!((binding.components ?? []) as { use?: { contract?: string } }[]).some((c) => c.use?.contract === a.component)) errors.push(`${a.binding} does not map ${a.component}`)
  if (errors.length) throw new Error(`Evidence adapter ${a.kind}: ${errors.join("; ")}.`)
}

/** The complete key manifest of one registration. */
function manifestOf(a: EvidenceAdapter, ctx: EvidenceContext, t: ParityTimings): Manifest {
  checkIdentity(a, ctx)
  const engine = ctx.once("engine", () =>
    sha256(ENGINE_SOURCES.flatMap((d) => filesUnder(join(ctx.repo, d))).map((f) => `${f.slice(ctx.repo.length)}\u0000${sha256(readFileSync(f))}`).join("\n")),
  )
  return {
    kind: a.kind,
    component: { id: a.component, digest: ctx.digest(ctx.json(a.files.component)) },
    configuration: { id: ctx.configuration.id, digest: ctx.digest(ctx.configuration) },
    binding: { id: a.binding, digest: ctx.digest(ctx.json(a.files.binding)) },
    engine,
    vocabulary: { transforms: ctx.file("packages/contracts/vocabularies/transforms.json"), styleProperties: ctx.file("packages/contracts/vocabularies/style-properties.json") },
    // Contract schemas: a schema version or shape change invalidates conservatively.
    schemas: ctx.once("schemas", () => sha256(readdirSync(join(ctx.repo, "packages/contracts/schemas")).sort().map((f) => `${f}\u0000${ctx.file(`packages/contracts/schemas/${f}`)}`).join("\n"))),
    tolerances: PARITY_TOLERANCES,
    runtime: { node: process.version, v8: process.versions.v8 },
    ...a.key(ctx, t),
  }
}

/** The key manifests of every registration, by kind (tests and invalidation checks). */
export function registryManifests(root: string, registry: EvidenceRegistry): Record<string, Manifest> {
  const ctx = evidenceContext(root)
  const t = { binding: "", hit: false, dependencyMs: 0, keyMs: 0, readMs: 0, verifyMs: 0, parseMs: 0, evaluateMs: 0, writeMs: 0 }
  return Object.fromEntries(registry.adapters.map((a) => [a.kind, manifestOf(a, ctx, t)]))
}

export interface ParityProviderOptions {
  /** Evidence cache directory (and storage budget), or false (default) for the uncached path: no reads, no writes. */
  cache?: ({ dir: string } & EvidenceCacheOptions) | false
  /** Per-pair timings of `prepare` (benchmarks). */
  timings?: ParityTimings[]
}

export interface Pair {
  component: string
  binding: string
}

/**
 * Static parity on demand over a registry, structurally a docs `ParityProvider`. Construction
 * reads nothing. `prepare` computes the reports of the requested pairs (from the evidence cache
 * when a valid entry exists, otherwise from the engines); `evaluate` returns a prepared report and
 * fails for anything else. Pairs without a registration are unsupported: nothing is prepared for
 * them and they never yield evidence.
 */
export function registryProvider(root: string, registry: EvidenceRegistry, options: ParityProviderOptions = {}) {
  const cache = options.cache ? evidenceCache(options.cache.dir, options.cache) : undefined
  const reports = new Map<EvidenceAdapter, Record<string, unknown>>()
  let context: EvidenceContext | undefined
  const ctx = () => (context ??= evidenceContext(root))

  const prepareOne = async (a: EvidenceAdapter) => {
    const t: ParityTimings = { binding: a.binding, hit: false, dependencyMs: 0, keyMs: 0, readMs: 0, verifyMs: 0, parseMs: 0, evaluateMs: 0, writeMs: 0 }
    let at = performance.now()
    // The uncached path checks identities too, so both paths fail alike.
    const manifest = cache ? manifestOf(a, ctx(), t) : (checkIdentity(a, ctx()), undefined)
    t.keyMs = performance.now() - at - t.dependencyMs
    const finish = (payload: Record<string, unknown>) => {
      reports.set(a, a.live ? { ...payload, ...a.live(ctx()) } : payload)
      options.timings?.push(t)
    }
    if (cache && manifest) {
      const found = cache.get(manifest, a.isPayload, t)
      if (found.hit) {
        t.hit = true
        return finish(found.payload)
      }
      t.reason = found.reason
    }
    at = performance.now()
    const payload = await a.evaluate(ctx())
    t.evaluateMs = performance.now() - at
    at = performance.now()
    if (cache && manifest) cache.set(manifest, payload)
    t.writeMs = performance.now() - at
    finish(payload)
  }

  const supports = (component: string, binding: string) => registry.get(component, binding) !== undefined
  return {
    pairs: registry.adapters.map(({ component, binding }) => ({ component, binding })) as Pair[],
    supports,
    async prepare(pairs: readonly Pair[]): Promise<void> {
      for (const { component, binding } of pairs) {
        const a = registry.get(component, binding)
        if (a && !reports.has(a)) await prepareOne(a)
      }
    },
    evaluate(component: string, binding: string): Record<string, unknown> {
      const a = registry.get(component, binding)
      if (!a) throw new Error(`No parity engine for ${component} and ${binding}.`)
      const r = reports.get(a)
      if (!r) throw new Error(`Parity for ${component} and ${binding} was not prepared.`)
      return r
    },
  }
}
