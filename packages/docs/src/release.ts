// Publication dry-run (docs/specs/release.md): a versioned, immutable, independently verifiable
// release candidate built only from a public generation (authorized public projections over the
// complete closure), its artifact tree and the upstream lock. Every publication requirement is a
// gate; any missing, unresolved or unapproved requirement rejects the candidate. Pure: the CLI
// reads inputs and writes the candidate; nothing is published or deployed.

import { sha256Hex } from "@shadgentic/contracts"
import { ARTIFACT_FORMAT, ARTIFACT_MANIFEST, ARTIFACT_ROOT, serialize, verifyArtifacts, type ArtifactManifest } from "./artifacts.ts"
import type { GenerateResult } from "./generate.ts"
import { scanOutput } from "./generate.ts"

/** Format of the release manifest. Independent of artifact format, schema, contract and release versions. */
export const RELEASE_FORMAT = "1"
export const RELEASE_MANIFEST = "release.json"
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/
export const REGISTRY_NOT_INSTALLABLE =
  "Registry metadata only. Upstream registry items are served from mutable, unversioned URLs without integrity verification, so reproducible installation cannot be guaranteed (docs/discovery/0006-step5e-registry.md)."

/** The upstream lock fields the release reads (packages/specification/upstream.lock.json). */
export interface LockInput {
  upstreams: {
    id: string
    repository: string
    commit: string
    license: string
    files: { local: { path: string }; source: { path: string; sha256: string }; registry: { url: string; contentSha256: string }; reproduction: { status: string } }[]
  }[]
}

export interface BlockerInput {
  id: string
  title: string
  status: string
  blocksRelease?: boolean
}

export interface ReleaseManifest {
  releaseFormat: typeof RELEASE_FORMAT
  release: { version: string; status: "candidate" }
  generator: { name: string; version: string }
  versions: {
    release: string
    releaseFormat: string
    artifactFormat: string
    mappingIndex: string | null
    transformVocabulary: string | null
    schemas: { uri: string; version: string }[]
    contracts: { id: string; kind: string; version: string }[]
  }
  /** Every file of the candidate except this manifest, with its digest. */
  files: { path: string; sha256: string; bytes: number }[]
  artifacts: ArtifactManifest["artifacts"]
  licenses: { spdx: string; artifacts: string[] }[]
  upstreams: { id: string; repository: string; commit: string; license: string; items: { item: string; source: string; sourceSha256: string; registryUrl: string; registryContentSha256: string; reproduction: string }[] }[]
  registry: { installable: false; reason: string; items: { contract: string; upstream: string; item: string }[] }
  notices: string[]
}

export type ReleaseResult = { ok: true; manifest: ReleaseManifest; files: Record<string, string>; candidateDigest: string } | { ok: false; errors: string[] }

const utf8 = (s: string) => new TextEncoder().encode(s)
const entry = (path: string, text: string) => ({ path, sha256: `sha256:${sha256Hex(utf8(text))}`, bytes: utf8(text).length })

/** The lock upstream of each registry a contract can name. */
const REGISTRY_UPSTREAMS: Readonly<Record<string, string>> = { shadcn: "shadcn-ui" }

export function buildRelease(input: { generated: GenerateResult; version: string; lock: LockInput; blockers: readonly BlockerInput[] }): ReleaseResult {
  const g = input.generated
  if (!g.ok) return { ok: false, errors: g.errors }
  const errors: string[] = []
  if (g.dataset.audience !== "public") errors.push(`Release candidates come only from public generation, not "${g.dataset.audience}".`)
  if (!SEMVER.test(input.version)) errors.push(`Release version "${input.version}" is missing or not semantic.`)
  for (const b of input.blockers) if (b.blocksRelease && b.status !== "resolved") errors.push(`${b.id} blocks release and is ${b.status}: ${b.title}`)

  const artifactFiles = Object.fromEntries(Object.entries(g.files).filter(([p]) => p.startsWith(`${ARTIFACT_ROOT}/`)))
  const artifacts = g.artifacts.artifacts
  if (!artifacts.some((a) => a.role === "contract")) errors.push("No documents are authorized for publication.")
  errors.push(...verifyArtifacts(artifactFiles))
  for (const a of artifacts) {
    if (!a.licenses.length) errors.push(`${a.path} declares no license.`)
    if (a.role !== "mapping-index" && a.provenance === undefined) errors.push(`${a.path} declares no provenance.`)
  }

  // Upstream references: every included contract's upstream item must resolve to exactly one
  // locked, reproduced upstream file of the registry it names (AI Elements has a code-block too).
  const upstreams = new Map<string, ReleaseManifest["upstreams"][number]>()
  const registryItems: ReleaseManifest["registry"]["items"] = []
  for (const c of g.dataset.components) {
    const ref = c.document.upstream as { registry?: string; item?: string } | undefined
    if (!ref?.item) continue
    const upstreamId = ref.registry ? REGISTRY_UPSTREAMS[ref.registry] : undefined
    if (!upstreamId) {
      errors.push(`${c.id}: upstream registry "${ref.registry}" is not a known registry.`)
      continue
    }
    const matches = input.lock.upstreams.filter((u) => u.id === upstreamId).flatMap((u) => u.files.filter((f) => f.registry.url.endsWith(`/${ref.item}.json`)).map((f) => ({ u, f })))
    if (matches.length !== 1) {
      errors.push(`${c.id}: upstream ${ref.registry}/${ref.item} resolves to ${matches.length} locked files; exactly one is required.`)
      continue
    }
    const { u, f } = matches[0]!
    if (f.reproduction.status !== "verified") errors.push(`${c.id}: upstream ${ref.item} is not reproduced (${f.reproduction.status}).`)
    const up = upstreams.get(u.id) ?? { id: u.id, repository: u.repository, commit: u.commit, license: u.license, items: [] }
    up.items.push({ item: ref.item, source: f.source.path, sourceSha256: f.source.sha256, registryUrl: f.registry.url, registryContentSha256: f.registry.contentSha256, reproduction: f.reproduction.status })
    upstreams.set(u.id, up)
    registryItems.push({ contract: c.id, upstream: u.id, item: ref.item })
  }
  if (errors.length) return { ok: false, errors }

  const byPath = (a: { path: string }, b: { path: string }) => (a.path < b.path ? -1 : 1)
  const licenses = new Map<string, string[]>()
  for (const a of artifacts) for (const l of a.licenses) licenses.set(l, [...(licenses.get(l) ?? []), a.path])
  const schemas = new Map(artifacts.filter((a) => a.schema).map((a) => [`${a.schema!.uri} ${a.schema!.version}`, a.schema!]))
  const manifest: ReleaseManifest = {
    releaseFormat: RELEASE_FORMAT,
    release: { version: input.version, status: "candidate" },
    generator: { ...g.manifest.generator },
    versions: {
      release: input.version,
      releaseFormat: RELEASE_FORMAT,
      artifactFormat: ARTIFACT_FORMAT,
      mappingIndex: g.artifacts.versions.mappingIndex,
      transformVocabulary: g.artifacts.versions.transformVocabulary,
      schemas: [...schemas.values()].sort((a, b) => (a.uri < b.uri ? -1 : 1)),
      contracts: artifacts.filter((a) => a.role === "contract").map((a) => ({ id: a.id, kind: a.kind, version: a.version })),
    },
    files: Object.entries(artifactFiles).map(([p, t]) => entry(p, t)).sort(byPath),
    artifacts,
    licenses: [...licenses].map(([spdx, paths]) => ({ spdx, artifacts: paths.sort() })).sort((a, b) => (a.spdx < b.spdx ? -1 : 1)),
    upstreams: [...upstreams.values()].map((u) => ({ ...u, items: u.items.sort((a, b) => (a.item < b.item ? -1 : 1)) })).sort((a, b) => (a.id < b.id ? -1 : 1)),
    registry: { installable: false, reason: REGISTRY_NOT_INSTALLABLE, items: registryItems.sort((a, b) => (a.contract < b.contract ? -1 : 1)) },
    notices: ["Release candidate from a publication dry-run. Not published, not deployed and not an approval to publish."],
  }
  const files = { ...artifactFiles, [RELEASE_MANIFEST]: serialize(manifest) }
  const leaks = Object.entries(files).flatMap(([name, text]) => scanOutput(name, text, g.sensitive))
  const verified = verifyRelease(files)
  if (leaks.length || verified.length) return { ok: false, errors: [...leaks, ...verified] }
  return { ok: true, manifest, files, candidateDigest: `sha256:${sha256Hex(utf8(files[RELEASE_MANIFEST]!))}` }
}

/**
 * Verifies a release candidate on its own: the manifest is canonical, every file is listed with
 * matching bytes and nothing else is present, the artifact tree verifies against its manifest,
 * and the release manifest agrees with the artifact manifest.
 */
export function verifyRelease(files: Readonly<Record<string, string>>): string[] {
  const text = files[RELEASE_MANIFEST]
  if (text === undefined) return [`${RELEASE_MANIFEST} is missing`]
  const errors: string[] = []
  const m = JSON.parse(text) as ReleaseManifest
  if (text !== serialize(m)) errors.push(`${RELEASE_MANIFEST} is not canonically serialized`)
  if (m.releaseFormat !== RELEASE_FORMAT || m.versions.release !== m.release.version || !SEMVER.test(m.release.version)) errors.push(`${RELEASE_MANIFEST} has inconsistent versions`)
  if (m.registry.installable !== false) errors.push("registry metadata must not be installable")
  const listed = new Set(m.files.map((f) => f.path))
  for (const p of Object.keys(files)) if (p !== RELEASE_MANIFEST && !listed.has(p)) errors.push(`${p} is not listed in the release manifest`)
  for (const f of m.files) {
    const t = files[f.path]
    if (t === undefined) errors.push(`${f.path} is listed but missing`)
    else if (entry(f.path, t).sha256 !== f.sha256 || entry(f.path, t).bytes !== f.bytes) errors.push(`${f.path} does not match its release digest`)
  }
  errors.push(...verifyArtifacts(files))
  const artifactManifest = files[ARTIFACT_MANIFEST]
  if (artifactManifest && serialize((JSON.parse(artifactManifest) as ArtifactManifest).artifacts) !== serialize(m.artifacts)) errors.push("release and artifact manifests disagree")
  return errors
}

/** The website and the releases repository receive the same candidate bytes under their own roots. */
export function releaseTargets(files: Readonly<Record<string, string>>, version: string): Record<"website" | "releases-repository", Record<string, string>> {
  const under = (prefix: string) => Object.fromEntries(Object.entries(files).map(([p, t]) => [`${prefix}/${p}`, t]))
  return { website: under(`releases/${version}`), "releases-repository": under(version) }
}
