// Pure, deterministic documentation dataset generation. No file system, environment or clock:
// the CLI wrapper reads inputs, enforces where outputs may go and writes files.

import { canonicalize, digest, PRIVATE_IDENTIFIER_PATTERNS, sha256Hex, type JsonValue } from "@shadgentic/contracts"
import { buildModel, createResolver, directReferences, resolveConfiguration, serializeResolved } from "@shadgentic/tokens"
import { findLeaks, isAuthorizedForPublication, mappingIndexFromRun, runValidation, type InputDocument, type LoadedDocument, type MappingIndex } from "@shadgentic/validation"
import { ARTIFACT_ROOT, buildArtifacts, verifyArtifacts, type ArtifactManifest } from "./artifacts.ts"
import { closureViolations, definitions, dependencies } from "./closure.ts"
import type { Audience, DocsDataset, DocumentRef, EvidenceStatus, Manifest, ParityInput, ProjectedDocument, TokenEntry } from "./dataset.ts"
import { availabilityOf, isParityProvider, summarizeParity, type ParityProvider } from "./parity.ts"
import { typographyRecipes, type TextStyleCapture } from "./typography.ts"

export const GENERATOR = { name: "@shadgentic/docs", version: "0.1.0" } as const
/** The dataset files; the artifact tree under `artifacts/` is listed by its own manifest. */
export const OUTPUT_FILES = ["dataset.json", "manifest.json"] as const
export const INTERNAL_NOTICE = "Internal audience: contains unpublished specification data. Never deploy or publish."

type Obj = Record<string, any>

export type GenerateResult =
  | {
      ok: true
      dataset: DocsDataset
      manifest: Manifest
      artifacts: ArtifactManifest
      /** Every output file by relative path: the dataset files and the artifact tree. */
      files: Record<string, string>
      /** Private strings of all inputs, for scanning written files. Never serialized. */
      sensitive: ReadonlySet<string>
    }
  | { ok: false; errors: string[] }

const sorted = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted((v as Obj)[k])])) : v
const serialize = (v: unknown) => JSON.stringify(sorted(v), null, 2) + "\n"
const PLATFORM: Record<string, "code" | "figma"> = { "binding.code": "code", "binding.figma": "figma" }
const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
// Public 40-hex values: provenance source revisions and locked upstream commits (release manifests).
const PUBLIC_HASH = /\/provenance\/sources\/\d+\/revision$|^\/upstreams\/\d+\/commit$/

/** Scans a final output for private strings and private identifier shapes. */
export function scanOutput(name: string, text: string, sensitive: ReadonlySet<string>): string[] {
  const parsed = JSON.parse(text) as JsonValue
  const errors = findLeaks(parsed, sensitive).map((l) => `${name}${l.pointer}: private value (${l.match} match)`)
  const walk = (n: unknown, at: string) => {
    if (typeof n === "string") {
      const hit = PRIVATE_IDENTIFIER_PATTERNS.find((p) => p.test(n))
      if (hit && !(hit.name === "40-hex key" && PUBLIC_HASH.test(at))) errors.push(`${name}${at}: looks like a ${hit.name}`)
    } else if (Array.isArray(n)) n.forEach((x, i) => walk(x, `${at}/${i}`))
    else if (n && typeof n === "object") for (const [k, v] of Object.entries(n)) walk(v, `${at}/${k}`)
  }
  // Internal manifests list source sha256 digests by design; they never reach public output.
  walk(name === "manifest.json" ? { ...(parsed as Obj), internal: undefined } : parsed, "")
  return errors
}

/** The documents an audience includes: every projected document (internal), or the authorized ones over their complete closure (public). */
function includedDocuments(run: ReturnType<typeof runValidation>, audience: Audience): { ok: true; included: LoadedDocument[] } | { ok: false; errors: string[] } {
  const documents = run.ctx.documents as LoadedDocument[]
  const projected = documents.filter((d) => run.projections.has(d.path))
  const selected = new Set(projected.filter((d) => audience === "internal" || isAuthorizedForPublication(d)).map((d) => d.path))
  if (audience === "public") {
    const violations = closureViolations(documents, selected)
    if (violations.length) return { ok: false, errors: violations.map((v) => `${v.document} is published but depends on unpublished ${v.dependsOn} (via ${v.via.join(" -> ")})`) }
  }
  return { ok: true, included: documents.filter((d) => selected.has(d.path)).sort((a, b) => ((a.data.id as string) < (b.data.id as string) ? -1 : 1)) }
}

/** Every pair where an included binding maps an included component. */
function includedPairs(included: readonly LoadedDocument[]) {
  const ids = new Set(included.map((d) => d.data.id as string))
  return included
    .filter((d) => d.kind === "binding.figma" || d.kind === "binding.code")
    .flatMap((b) =>
      // A contract drawn by several Figma component sets is one pair (one entry per set).
      [...new Set((((b.data as Obj).components ?? []) as Obj[]).map((c) => c.use?.contract as string))]
        .filter((c) => ids.has(c))
        .map((component) => ({ component, binding: b.data.id as string, platform: PLATFORM[b.kind]! })),
    )
}

/** Component–binding pairs with an engine where an included binding maps an included component. */
function requiredPairs(included: readonly LoadedDocument[], supports: ParityProvider["supports"]) {
  return includedPairs(included)
    .filter((p) => supports(p.component, p.binding))
    .map(({ component, binding }) => ({ component, binding }))
}

/**
 * The parity pairs `generateDocs` will request for these inputs and audience, so asynchronous
 * providers can prepare exactly those (and nothing for unauthorized output). Reuses the same
 * validation run; invalid inputs require nothing because generation fails before parity.
 */
export function parityPairs(inputs: InputDocument[], options: { audience?: Audience; supports: ParityProvider["supports"] }): { component: string; binding: string }[] {
  const run = runValidation(inputs)
  if (run.report.summary.errors > 0) return []
  const selection = includedDocuments(run, options.audience ?? "public")
  return selection.ok ? requiredPairs(selection.included, options.supports) : []
}

export function generateDocs(
  inputs: InputDocument[],
  options: { audience?: Audience; parity?: readonly ParityInput[] | ParityProvider; /** Figma text-style evidence for the internal Typography recipes; ignored for the public audience. */ typography?: TextStyleCapture } = {},
): GenerateResult {
  const audience: Audience = options.audience ?? "public"
  const run = runValidation(inputs)
  if (run.report.summary.errors > 0) return { ok: false, errors: run.report.diagnostics.filter((d) => d.severity === "error").map((d) => `${d.code} ${d.path}#${d.pointer} ${d.message}`) }
  if (run.report.summary.documents === 0) return { ok: false, errors: ["No contract documents."] }

  const documents = run.ctx.documents as LoadedDocument[]
  const selection = includedDocuments(run, audience)
  if (!selection.ok) return selection
  const included = selection.included
  const projection = (d: LoadedDocument) => run.projections.get(d.path)!.document as Obj
  const ref = (d: LoadedDocument): DocumentRef => ({
    id: d.data.id as string,
    kind: d.kind,
    version: d.data.version as string,
    status: d.data.status as string,
    publicDigest: digest(projection(d) as JsonValue),
  })
  const doc = (d: LoadedDocument): ProjectedDocument => ({ ...ref(d), document: projection(d) as ProjectedDocument["document"] })
  const ofKind = (...kinds: string[]) => included.filter((d) => kinds.includes(d.kind))

  // Tokens: resolved from public projections only, by the shared token engine.
  const configurations = ofKind("configuration")
  const sets = ofKind("token-set")
  const model = buildModel(configurations.map(projection) as never, sets.map(projection) as never)
  const resolvers = (["light", "dark"] as const).map((mode) => {
    const c = model.configurations.has("sg.config.canonical") ? resolveConfiguration(model, "sg.config.canonical", { "sg.config.axis.color-mode": `sg.config.color-mode.${mode}` }) : undefined
    return c?.ok ? createResolver(model, c.selection) : undefined
  })
  const tokens: TokenEntry[] = sets.flatMap((s) => {
    const set = projection(s)
    return (set.tokens as Obj[]).map((t) => {
      const resolve = (i: 0 | 1) => {
        const r = resolvers[i]?.resolve(t.id)
        return r?.status === "resolved" ? (serializeResolved(r.value) as JsonValue) : null
      }
      const light = resolve(0)
      const dark = resolve(1)
      return {
        id: t.id,
        tokenSet: set.id,
        type: t.type,
        tier: t.tier,
        ...(t.axes ? { axes: t.axes } : {}),
        definition: (t.values ?? t.value) as JsonValue,
        license: t.license ? { spdx: t.license.spdx, level: "token" } : { spdx: set.license.spdx, level: "token-set" },
        provenance: (t.provenance ?? set.provenance) as JsonValue,
        resolved: light === null && dark === null ? null : { light, dark },
        references: directReferences(t as never),
      } as TokenEntry
    })
  })

  // Mapping indexes: the shared index builder over the same validation run, one per owner of an
  // included binding. The public index only admits authorized documents (as `selected` does).
  const includedIds = new Map(included.map((d) => [d.data.id as string, d]))
  const owners = [...new Set(ofKind("binding.figma", "binding.code").map((d) => `${(d.data as Obj).owner.kind}:${(d.data as Obj).owner.id}`))].sort()
  const mappings: MappingIndex[] = []
  for (const owner of owners) {
    const r = mappingIndexFromRun(run, { owner, audience })
    if (!r.ok) return { ok: false, errors: r.reasons }
    mappings.push(r.index)
  }

  // Static parity: only for an included component and binding. A provider is asked only for the
  // pairs this output publishes (an included binding mapping an included component); evidence
  // given up front for unknown documents is an error.
  let evidence: readonly ParityInput[]
  if (isParityProvider(options.parity)) {
    const provider = options.parity
    const required = requiredPairs(included, provider.supports)
    const evaluated: ParityInput[] = []
    for (const pair of required) {
      try {
        evaluated.push({ ...pair, report: provider.evaluate(pair.component, pair.binding) })
      } catch (e) {
        return { ok: false, errors: [`Parity evaluation failed for ${pair.component} and ${pair.binding}: ${(e as Error).message}`] }
      }
    }
    evidence = evaluated
  } else {
    evidence = options.parity ?? []
    const knownIds = new Set(documents.map((d) => d.data.id as string))
    const parityErrors = evidence.flatMap((p) => [p.component, p.binding].filter((id) => !knownIds.has(id)).map((id) => `Parity evidence names unknown document ${id}.`))
    if (parityErrors.length) return { ok: false, errors: parityErrors }
  }
  const parity = evidence
    .filter((p) => includedIds.get(p.component) && PLATFORM[includedIds.get(p.binding)?.kind ?? ""])
    .map((p) => summarizeParity(p, PLATFORM[includedIds.get(p.binding)!.kind]!))
    .sort((a, b) => (`${a.component} ${a.binding}` < `${b.component} ${b.binding}` ? -1 : 1))
  // Availability for every included pair: never a summary or success for absent evidence.
  const byPair = new Map(evidence.map((p) => [`${p.component} ${p.binding}`, p.report as Obj]))
  const provider = isParityProvider(options.parity) ? options.parity : undefined
  const evidenceStatus: EvidenceStatus[] = includedPairs(included)
    .map((p) => {
      const report = byPair.get(`${p.component} ${p.binding}`)
      if (report) return { ...p, ...availabilityOf(report) }
      if (provider && !provider.supports(p.component, p.binding)) return { ...p, availability: "unsupported" as const, reason: "no evidence adapter is registered for this component and binding" }
      return { ...p, availability: "absent" as const, reason: "no static evidence was provided" }
    })
    .sort((a, b) => (`${a.component} ${a.binding}` < `${b.component} ${b.binding}` ? -1 : 1))

  // Typography foundation recipes (internal only: derived from Figma evidence, not a contract).
  let typography: DocsDataset["typography"]
  if (audience === "internal" && options.typography) {
    const variables = ofKind("binding.figma").flatMap((d) => (projection(d).variables ?? []) as Obj[])
    const r = typographyRecipes(options.typography, { variables }, tokens)
    if (!r.ok) return r
    typography = r.foundation
  }

  const dataset: DocsDataset = {
    datasetVersion: "3",
    audience,
    generator: { ...GENERATOR },
    notices: audience === "internal" ? [INTERNAL_NOTICE] : [],
    configuration: configurations[0] ? doc(configurations[0]) : null,
    tokenSets: sets.map(doc).sort(byId),
    tokens: tokens.sort(byId),
    components: ofKind("component", "subcomponent").map(doc).sort(byId),
    patterns: ofKind("pattern").map(doc).sort(byId),
    bindings: ofKind("binding.figma", "binding.code").map(doc).sort(byId),
    mappings,
    parity,
    evidence: evidenceStatus,
    ...(typography ? { typography } : {}),
  }
  const datasetDigest = digest(sorted(dataset) as JsonValue)
  const documentsRefs = included.map(ref).sort(byId)
  const manifest: Manifest = {
    manifestVersion: "1",
    audience,
    generator: { ...GENERATOR },
    datasetDigest,
    cacheKey: `sha256:${sha256Hex(new TextEncoder().encode(canonicalize([audience, GENERATOR.version, documentsRefs.map((d) => d.publicDigest), ...(typography ? [digest(typography as unknown as JsonValue)] : [])] as JsonValue)))}`,
    documents: documentsRefs,
    ...(audience === "internal" ? { internal: { sources: run.report.inputs } } : {}),
  }
  const defs = definitions(documents)
  const pathToId = new Map(documents.map((d) => [d.path, d.data.id as string]))
  const artifacts = buildArtifacts(
    included.map((d) => ({ ...ref(d), document: projection(d), dependsOn: dependencies(d, defs).map((p) => pathToId.get(p)!) })),
    mappings,
    { audience, generator: GENERATOR, notices: dataset.notices },
  )
  if (!artifacts.ok) return { ok: false, errors: artifacts.errors }
  const files: Record<string, string> = { "dataset.json": serialize(dataset), "manifest.json": serialize(manifest), ...artifacts.files }
  const leaks = Object.entries(files).flatMap(([name, text]) => scanOutput(name, text, run.sensitive))
  if (leaks.length) return { ok: false, errors: leaks }
  return { ok: true, dataset, manifest, artifacts: artifacts.manifest, files, sensitive: run.sensitive }
}

/**
 * Verifies written outputs against a fresh generation for the expected audience. Rejects
 * datasets of another audience, stale or cached datasets, extra files and internal markers in
 * public output.
 */
export function verifyOutput(written: Record<string, string>, fresh: GenerateResult, audience: Audience): string[] {
  if (!fresh.ok) return fresh.errors
  const errors: string[] = []
  const names = Object.keys(written).sort()
  const expected = Object.keys(fresh.files).sort()
  if (JSON.stringify(names) !== JSON.stringify(expected)) errors.push(`expected exactly ${expected.join(", ")}; found ${names.join(", ") || "nothing"}`)
  for (const name of expected) {
    const text = written[name]
    if (text === undefined) continue
    let parsed: Obj
    try {
      parsed = JSON.parse(text) as Obj
    } catch {
      errors.push(`${name} is not JSON`)
      continue
    }
    // Contract and binding artifacts carry no audience; every other output must match it.
    const hasAudience = !name.startsWith(`${ARTIFACT_ROOT}/`) || "audience" in parsed
    if (hasAudience && parsed.audience !== audience) errors.push(`${name} is for audience "${parsed.audience}", expected "${audience}"`)
    if (audience === "public" && (text.includes(INTERNAL_NOTICE) || "internal" in parsed)) errors.push(`${name} contains internal data`)
    if (text !== fresh.files[name]) errors.push(`${name} is stale or was not produced by this generator for the current contracts`)
  }
  errors.push(...verifyArtifacts(written))
  return errors
}
