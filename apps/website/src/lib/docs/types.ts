// The documentation dataset as the website reads it (@shadgentic/docs,
// schemas/docs-dataset.schema.json). Only the fields the pages use are typed here.

export type Audience = "public" | "internal"
type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
// Projected contract documents are open JSON, validated by the dataset schema upstream.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Obj = { [key: string]: any }

export interface ProjectedDocument {
  id: string
  kind: string
  version: string
  status: string
  publicDigest: string
  document: Obj
}

export interface TokenEntry {
  id: string
  tokenSet: string
  type: string
  tier: string
  license: { spdx: string; level: "token" | "token-set" }
  resolved: { light: Json; dark: Json } | null
  references: string[]
}

/** Mapping index, one per binding owner (schemas/mapping-index.schema.json in the docs package). */
export interface MappingIndex {
  owner: string
  audience: Audience
  contracts: { id: string; kind: string; version: string }[]
  bindings: { id: string; kind: string; version: string }[]
  entries: Obj[]
  notRepresented: Obj[]
  platformOnly: Obj[]
  digest: string
}

/** Sanitized static parity summary (@shadgentic/docs). */
export interface ParitySummary {
  component: string
  binding: string
  platform: "code" | "figma"
  reportVersion: number
  scope: string
  assumptions: string[]
  coverage: Record<string, string | number | boolean>
  evidence: Record<string, string | number | boolean>
  value: Record<string, number>
  dependency: Record<string, number>
  categories: Record<string, string>
  exclusions: { deferred: { context: string; note: string }[]; unrepresented: string[]; unsupported: string[]; anatomyProblems: number }
  groups: { part: string; property: string; token?: string; value: string; dependency?: string; side?: string; assignments: number }[]
  observation?: { complete: boolean; dimensions: { kind: string; id: string; classification: string }[] }
}

/** Evidence availability for one component and binding (@shadgentic/docs). */
export interface EvidenceStatus {
  component: string
  binding: string
  platform: "code" | "figma"
  availability: "available" | "incomplete" | "absent" | "unsupported"
  reason: string
}

export interface DocsDataset {
  datasetVersion: "3"
  audience: Audience
  generator: { name: string; version: string }
  notices: string[]
  configuration: ProjectedDocument | null
  tokenSets: ProjectedDocument[]
  tokens: TokenEntry[]
  components: ProjectedDocument[]
  /** Pattern contracts; absent in datasets generated before Step 6g-0. */
  patterns?: ProjectedDocument[]
  bindings: ProjectedDocument[]
  mappings: MappingIndex[]
  parity: ParitySummary[]
  evidence: EvidenceStatus[]
  /** Typography foundation recipes (Step 6h-3); internal audience only. */
  typography?: TypographyFoundation
}

export interface RecipeValue {
  property: string
  status: "bound" | "matched" | "default" | "unrepresented"
  token?: string
  value?: Json
  figma: string
  note?: string
}

export interface TypographyFoundation {
  recipes: { style: string; group: string; values: RecipeValue[]; limitations: string[] }[]
  notes: string[]
}

export interface Manifest {
  manifestVersion: "1"
  audience: Audience
  generator: { name: string; version: string }
  datasetDigest: string
  cacheKey: string
  documents: { id: string; kind: string; version: string; status: string; publicDigest: string }[]
  internal?: unknown
}

export interface LoadedDocs {
  audience: Audience
  dataset: DocsDataset
  manifest: Manifest
}
