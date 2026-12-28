// Machine-readable artifacts (docs/specs/artifacts.md): sanitized canonical contracts, public
// bindings and mapping indexes at versioned paths, plus a digest manifest. Built only from the
// documents the dataset includes (authorized over the dependency closure for the public
// audience) and verified against the manifest after every generation and on --check.

import { digest, sha256Hex, type JsonValue } from "@shadgentic/contracts"
import { indexDigest, type MappingIndex } from "@shadgentic/validation"
import type { Audience } from "./dataset.ts"

/** Layout and manifest format of the artifact tree. Distinct from schema, contract and release versions. */
export const ARTIFACT_FORMAT = "1"
export const ARTIFACT_ROOT = `artifacts/v${ARTIFACT_FORMAT}`
export const ARTIFACT_MANIFEST = `${ARTIFACT_ROOT}/manifest.json`
export const RELEASE_NOTICE =
  "Not a release. Release versions are assigned only when artifacts are distributed; schema versions and contract versions are listed per artifact."

const CANONICAL_KINDS = new Set(["configuration", "token-set", "component", "subcomponent", "pattern"])
const SEGMENT = /^[a-z0-9]+([.-][a-z0-9]+)*$/
const ID = /\bsg(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+/g

type Obj = Record<string, any>

export interface ArtifactEntry {
  path: string
  role: "contract" | "binding" | "mapping-index"
  /** sha256 of the exact file bytes. */
  sha256: string
  bytes: number
  /** Contracts and bindings: the document; mapping indexes: the owner. */
  id: string
  kind: string
  /** The document's own version (contract or binding), or the index format version. */
  version: string
  status?: string
  /** The JSON Schema the document conforms to, and that schema's version. */
  schema?: { uri: string; version: string }
  /** Canonical digest (JCS sha256) of the content, as recorded in the dataset or index. */
  contentDigest: string
  licenses: string[]
  provenance?: JsonValue
  /** Documents this artifact references or is derived from; each is itself an artifact. */
  dependsOn: string[]
}

export interface ArtifactManifest {
  artifactFormat: typeof ARTIFACT_FORMAT
  audience: Audience
  generator: { name: string; version: string }
  versions: { artifactFormat: string; mappingIndex: string | null; transformVocabulary: string | null; release: null }
  notices: string[]
  artifacts: ArtifactEntry[]
}

export interface ArtifactDocument {
  id: string
  kind: string
  version: string
  status: string
  publicDigest: string
  document: Obj
  dependsOn: string[]
}

const utf8 = (s: string) => new TextEncoder().encode(s)
const sortedKeys = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sortedKeys) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortedKeys((v as Obj)[k])])) : v
/** Deterministic serialization: sorted keys, two-space indentation, LF, final newline. */
export const serialize = (v: unknown) => JSON.stringify(sortedKeys(v), null, 2) + "\n"

/** Every license expression the content declares (document and token level), sorted. */
function licensesOf(n: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(n)) n.forEach((x) => licensesOf(x, out))
  else if (n && typeof n === "object") {
    for (const [k, v] of Object.entries(n)) {
      if (k === "license" && v && typeof (v as Obj).spdx === "string") out.add((v as Obj).spdx)
      else licensesOf(v, out)
    }
  }
  return out
}

/** Shadgentic ids referenced anywhere in a JSON value (string values only). */
function referencedIds(n: unknown, out = new Set<string>()): Set<string> {
  if (typeof n === "string") for (const m of n.matchAll(ID)) out.add(m[0])
  else if (Array.isArray(n)) n.forEach((x) => referencedIds(x, out))
  else if (n && typeof n === "object") Object.values(n).forEach((x) => referencedIds(x, out))
  return out
}

/** Ids a canonical document or binding defines (the document, axes, values, configurations, tokens). */
function definedIds(doc: Obj): string[] {
  const out = [doc.id as string]
  for (const t of doc.tokens ?? []) if (typeof t?.id === "string") out.push(t.id)
  for (const a of doc.axes ?? []) {
    out.push(a.id)
    for (const v of a.values ?? []) out.push(v.id)
  }
  for (const c of doc.configurations ?? []) out.push(c.id)
  return out
}

export type ArtifactResult = { ok: true; files: Record<string, string>; manifest: ArtifactManifest } | { ok: false; errors: string[] }

export function buildArtifacts(
  documents: readonly ArtifactDocument[],
  indexes: readonly MappingIndex[],
  context: { audience: Audience; generator: { name: string; version: string }; notices: string[] },
): ArtifactResult {
  const errors: string[] = []
  const files: Record<string, string> = {}
  const artifacts: ArtifactEntry[] = []
  const add = (path: string, content: unknown, entry: Omit<ArtifactEntry, "path" | "sha256" | "bytes">) => {
    const text = serialize(content)
    files[path] = text
    artifacts.push({ path, sha256: `sha256:${sha256Hex(utf8(text))}`, bytes: utf8(text).length, ...entry })
  }

  for (const d of documents) {
    if (!SEGMENT.test(d.id) || !SEGMENT.test(d.version)) {
      errors.push(`${d.id}@${d.version} cannot form a safe artifact path`)
      continue
    }
    const role = CANONICAL_KINDS.has(d.kind) ? "contract" : "binding"
    if (typeof d.document.$schema !== "string" || typeof d.document.schemaVersion !== "string") errors.push(`${d.id} declares no schema or schema version`)
    add(`${ARTIFACT_ROOT}/${role}s/${d.id}/${d.version}.json`, d.document, {
      role,
      id: d.id,
      kind: d.kind,
      version: d.version,
      status: d.status,
      schema: { uri: String(d.document.$schema), version: String(d.document.schemaVersion) },
      contentDigest: d.publicDigest,
      licenses: [...licensesOf(d.document)].sort(),
      ...(d.document.provenance !== undefined ? { provenance: d.document.provenance as JsonValue } : {}),
      dependsOn: [...d.dependsOn].sort(),
    })
  }

  const byId = new Map(documents.map((d) => [d.id, d]))
  for (const index of indexes) {
    const [kind, id] = index.owner.split(":")
    if (!kind || !id || !SEGMENT.test(kind) || !SEGMENT.test(id)) {
      errors.push(`owner ${index.owner} cannot form a safe artifact path`)
      continue
    }
    // A public index must never carry a digest of unpublished source content.
    if (context.audience === "public") {
      for (const c of index.contracts) if (c.canonicalDigest !== c.publicDigest) errors.push(`${c.id}: index would expose a digest of unpublished source content`)
    }
    const from = [...index.contracts, ...index.bindings].map((x) => x.id)
    add(`${ARTIFACT_ROOT}/mapping-indexes/${kind}.${id}.json`, index, {
      role: "mapping-index",
      id: index.owner,
      kind: "mapping-index",
      version: index.indexVersion,
      contentDigest: index.digest,
      licenses: [...new Set(from.flatMap((x) => [...licensesOf(byId.get(x)?.document)]))].sort(),
      dependsOn: [...new Set(from)].sort(),
    })
  }

  const manifest: ArtifactManifest = {
    artifactFormat: ARTIFACT_FORMAT,
    audience: context.audience,
    generator: { ...context.generator },
    versions: {
      artifactFormat: ARTIFACT_FORMAT,
      mappingIndex: indexes[0]?.indexVersion ?? null,
      transformVocabulary: indexes[0]?.transformVocabulary ?? null,
      release: null,
    },
    notices: [...context.notices, RELEASE_NOTICE],
    artifacts: artifacts.sort((a, b) => (a.path < b.path ? -1 : 1)),
  }
  files[ARTIFACT_MANIFEST] = serialize(manifest)
  errors.push(...verifyArtifacts(files))
  return errors.length ? { ok: false, errors } : { ok: true, files, manifest }
}

/**
 * Verifies an artifact tree against its manifest: every file listed and every listed file
 * present, byte digests and sizes, content digests, canonical serialization, and authorization:
 * every dependency is itself an artifact and every referenced id is defined by one.
 */
export function verifyArtifacts(files: Readonly<Record<string, string>>): string[] {
  const text = files[ARTIFACT_MANIFEST]
  if (text === undefined) return [`${ARTIFACT_MANIFEST} is missing`]
  const errors: string[] = []
  const manifest = JSON.parse(text) as ArtifactManifest
  if (text !== serialize(manifest)) errors.push(`${ARTIFACT_MANIFEST} is not canonically serialized`)
  const listed = new Map(manifest.artifacts.map((a) => [a.path, a]))
  for (const path of Object.keys(files)) if (path.startsWith(`${ARTIFACT_ROOT}/`) && path !== ARTIFACT_MANIFEST && !listed.has(path)) errors.push(`${path} is not listed in the manifest`)

  const documents = manifest.artifacts.filter((a) => a.role !== "mapping-index")
  const documentIds = new Set(documents.map((a) => a.id))
  const defined = new Set<string>()
  const parsed = new Map<string, Obj>()
  for (const a of manifest.artifacts) {
    const content = files[a.path]
    if (content === undefined) {
      errors.push(`${a.path} is listed but missing`)
      continue
    }
    const bytes = utf8(content)
    if (`sha256:${sha256Hex(bytes)}` !== a.sha256 || bytes.length !== a.bytes) errors.push(`${a.path} does not match its manifest digest`)
    const value = JSON.parse(content) as Obj
    parsed.set(a.path, value)
    if (content !== serialize(value)) errors.push(`${a.path} is not canonically serialized`)
    if (a.role === "mapping-index") {
      if (indexDigest(value as MappingIndex) !== a.contentDigest || value.digest !== a.contentDigest || value.owner !== a.id) errors.push(`${a.path} does not match its index digest`)
    } else {
      if (digest(value as JsonValue) !== a.contentDigest || value.id !== a.id || value.version !== a.version) errors.push(`${a.path} does not match its content digest`)
      for (const id of definedIds(value)) defined.add(id)
    }
    for (const dep of a.dependsOn) if (!documentIds.has(dep)) errors.push(`${a.path} depends on ${dep}, which is not an artifact`)
  }
  for (const [path, value] of parsed) {
    for (const id of referencedIds(value)) if (!defined.has(id)) errors.push(`${path} references ${id}, which no artifact defines`)
  }
  return errors
}
