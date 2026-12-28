// Deterministic mapping index (docs/specs/publication.md). Built exclusively from validated
// public projections, scoped to a single binding owner. The `public` audience additionally
// requires publication authorization; `internal` indexes are sanitized but not authorized.

import { canonicalize, digest, isPublicProjection, transformVocabulary, type JsonValue, type PublicProjection } from "@shadgentic/contracts"
import { runValidation, type InputDocument, type ValidateOptions, type ValidationRun } from "./pipeline.ts"
import { findLeaks, isAuthorizedForPublication } from "./rules/publication.ts"

export const INDEX_VERSION = "0.1.0"

export interface IndexOptions extends ValidateOptions {
  /** Binding owner, as `<kind>:<id>` (for example `shadgentic:sg` or `organization:acme`). */
  owner: string
  audience: "public" | "internal"
}

export interface IndexEntry {
  refs: string[]
  binding: string
  owner: string
  platform: "figma" | "code"
  platformName: string
  platformProperty?: { type: string; options?: string[] }
  [field: string]: JsonValue | undefined
}

export interface MappingIndex {
  indexVersion: string
  audience: "public" | "internal"
  owner: string
  transformVocabulary: string
  /** Canonical contracts with their authoritative revision: exact version and canonical digest, plus the public projection digest. */
  contracts: { id: string; kind: string; version: string; canonicalDigest: string; publicDigest: string }[]
  bindings: { id: string; kind: string; version: string; publicDigest: string }[]
  entries: IndexEntry[]
  notRepresented: { binding: string; scope: string; ref: string; value?: JsonValue; reason: string }[]
  platformOnly: { binding: string; contract: string; property: string; option?: string; deviation?: string }[]
  /** sha256 of the canonical index without this field. */
  digest: string
}

export type IndexResult = { ok: true; index: MappingIndex } | { ok: false; reasons: string[] }

const CANONICAL_KINDS = new Set(["configuration", "token-set", "component", "subcomponent", "pattern"])
const MAPPING_FIELDS = ["target", "transform", "values", "cardinality", "direction", "reversibility", "priority", "when", "fidelity", "deviation"]

export function buildMappingIndex(inputs: InputDocument[], options: IndexOptions): IndexResult {
  return mappingIndexFromRun(runValidation(inputs, options), options)
}

/** Builds the index from an existing validation run, so callers that already validated reuse it. */
export function mappingIndexFromRun(run: ValidationRun, options: Pick<IndexOptions, "owner" | "audience">): IndexResult {
  if (run.report.summary.errors > 0) {
    return { ok: false, reasons: [`Validation reported ${run.report.summary.errors} error(s); the index is not built.`] }
  }

  const contracts: MappingIndex["contracts"] = []
  const bindings: MappingIndex["bindings"] = []
  const entries: IndexEntry[] = []
  const notRepresented: MappingIndex["notRepresented"] = []
  const platformOnly: MappingIndex["platformOnly"] = []

  for (const doc of run.ctx.documents) {
    const projection = run.projections.get(doc.path)
    if (!projection || !isPublicProjection(projection)) return { ok: false, reasons: [`No valid public projection for ${doc.path}.`] }
    if (options.audience === "public" && !isAuthorizedForPublication(doc)) continue
    const d = projection.document

    if (CANONICAL_KINDS.has(projection.kind)) {
      contracts.push({
        id: projection.id,
        kind: projection.kind,
        version: String(d.version),
        canonicalDigest: digest(doc.data as unknown as JsonValue),
        publicDigest: digest(d as JsonValue),
      })
      continue
    }
    const owner = d.owner as { kind: string; id: string }
    if (`${owner.kind}:${owner.id}` !== options.owner) continue
    bindings.push({ id: projection.id, kind: projection.kind, version: String(d.version), publicDigest: digest(d as JsonValue) })
    collectEntries(projection, options.owner, entries, notRepresented, platformOnly)
  }

  const byKey = (a: { key: string }, b: { key: string }) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
  const sortBy = <T>(list: T[], key: (x: T) => string) =>
    list.map((x) => ({ key: key(x), x })).sort(byKey).map((y) => y.x)

  const body: Omit<MappingIndex, "digest"> = {
    indexVersion: INDEX_VERSION,
    audience: options.audience,
    owner: options.owner,
    transformVocabulary: transformVocabulary.version,
    contracts: sortBy(contracts, (c) => c.id),
    bindings: sortBy(bindings, (b) => b.id),
    entries: sortBy(entries, (e) => `${e.refs[0]}\u0000${e.binding}\u0000${e.platformName}\u0000${canonicalize(e as unknown as JsonValue)}`),
    notRepresented: sortBy(notRepresented, (n) => canonicalize(n as unknown as JsonValue)),
    platformOnly: sortBy(platformOnly, (p) => canonicalize(p as unknown as JsonValue)),
  }
  const leaks = findLeaks(body as unknown as JsonValue, run.sensitive)
  if (leaks.length) return { ok: false, reasons: leaks.map((l) => `Index would contain a sensitive value at ${l.pointer}.`) }
  return { ok: true, index: { ...body, digest: digest(body as unknown as JsonValue) } }
}

/** Recomputes the digest of an index, excluding the digest field itself. */
export function indexDigest(index: MappingIndex): string {
  const { digest: _omitted, ...body } = index
  return digest(body as unknown as JsonValue)
}

type Obj = { [key: string]: JsonValue }

function collectEntries(
  projection: PublicProjection,
  owner: string,
  entries: IndexEntry[],
  notRepresented: MappingIndex["notRepresented"],
  platformOnly: MappingIndex["platformOnly"],
) {
  const d = projection.document as Obj
  const binding = projection.id
  const platform = projection.kind === "binding.figma" ? "figma" : "code"
  const pick = (m: Obj) => Object.fromEntries(MAPPING_FIELDS.filter((f) => m[f] !== undefined).map((f) => [f, m[f]!]))
  const requires = (m: Obj) => transformVocabulary.transforms[(m.transform as Obj).name as string]?.requires ?? []
  const verification = (m: Obj) => ((m.verification as Obj | undefined)?.status as string) ?? "unverified"

  for (const n of (d.notRepresented as Obj[] | undefined) ?? []) {
    notRepresented.push({ binding, scope: "binding", ref: n.ref as string, ...(n.value !== undefined ? { value: n.value } : {}), reason: n.reason as string })
  }
  const tokens = ((platform === "figma" ? d.variables : d.tokens) as Obj[] | undefined) ?? []
  for (const t of tokens) {
    const name = platform === "figma" ? `${t.collection as string}/${t.name as string}` : ((t.transform as Obj).params as Obj | undefined)?.name ?? "derived"
    entries.push({
      refs: [t.token as string],
      binding,
      owner,
      platform,
      platformName: String(name),
      ...pick({ ...t, target: { token: t.token! } }),
      requires: [...requires(t)],
      verification: verification(t),
    })
  }

  for (const c of (d.components as Obj[] | undefined) ?? []) {
    const contract = (c.use as Obj).contract as string
    const lists: [string, Obj[]][] =
      platform === "figma"
        ? [["properties", (c.properties as Obj[]) ?? []]]
        : ["props", "states", "parts", "contexts"].map((k) => [k, ((c[k] as Obj[] | undefined) ?? [])])
    for (const [list, mappings] of lists) {
      for (const m of mappings) {
        const target = m.target as Obj
        const members = Array.isArray(target.states) ? (target.states as string[]) : [Object.values(target)[0] as string]
        const figmaProperty = m.figma as Obj | undefined
        const platformName = figmaProperty ? (figmaProperty.name as string) : list === "props" ? (m.name as string) : `${list}:${canonicalize(m.transform!)}`
        entries.push({
          refs: members.map((r) => `${contract}#${r}`).sort(),
          binding,
          owner,
          platform,
          platformName,
          ...(figmaProperty
            ? { platformProperty: { type: figmaProperty.type as string, ...(figmaProperty.options ? { options: figmaProperty.options as string[] } : {}) } }
            : {}),
          ...pick(m),
          requires: [...requires(m)],
          verification: verification(m),
        })
      }
    }
    for (const n of (c.notRepresented as Obj[] | undefined) ?? []) {
      notRepresented.push({ binding, scope: contract, ref: n.ref as string, ...(n.value !== undefined ? { value: n.value } : {}), reason: n.reason as string })
    }
    for (const p of (c.platformOnly as Obj[] | undefined) ?? []) {
      platformOnly.push({
        binding,
        contract,
        property: p.property as string,
        ...(p.option !== undefined ? { option: p.option as string } : {}),
        ...(p.deviation !== undefined ? { deviation: p.deviation as string } : {}),
      })
    }
  }
}
