// Documentation dataset (schemas/docs-dataset.schema.json). Public data only: sanitized public
// projections, resolved token values and verification labels. Never private identifiers,
// snapshots, approval evidence or internal source digests.

import type { MappingIndex } from "@shadgentic/validation"
import type { TypographyFoundation } from "./typography.ts"

export type Audience = "public" | "internal"
type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

export interface DocumentRef {
  id: string
  kind: string
  version: string
  status: string
  /** Digest of the public projection (never of the source document). */
  publicDigest: string
}

export interface ProjectedDocument extends DocumentRef {
  /** The validated public projection, unchanged. */
  document: { [key: string]: Json }
}

export interface TokenEntry {
  id: string
  tokenSet: string
  type: string
  tier: string
  axes?: string[]
  /** The token's own definition (value or per-axis values) from the public projection. */
  definition: Json
  /** Effective license and provenance: the token's own where declared, otherwise its set's. */
  license: { spdx: string; level: "token" | "token-set" }
  provenance: Json
  /** Canonical configuration, resolved by @shadgentic/tokens; null when it cannot be resolved here. */
  resolved: { light: Json; dark: Json } | null
  /** Direct references in any variant, sorted. */
  references: string[]
}

/** Static parity evidence for one component and binding, as produced by a parity engine. */
export interface ParityInput {
  component: string
  binding: string
  report: { [key: string]: unknown }
}

/**
 * Sanitized static parity summary: what was evaluated (scope, assumptions, denominators), the
 * result classes and what was excluded. Never examples, platform identifiers or raw values.
 */
export interface ParitySummary {
  component: string
  binding: string
  platform: "code" | "figma"
  reportVersion: number
  scope: string
  assumptions: string[]
  /** Denominators: what was enumerated and compared. */
  coverage: { [key: string]: string | number | boolean }
  /** The evidence the comparison read (for example a snapshot's capture time and completeness). */
  evidence: { [key: string]: string | number | boolean }
  value: { [category: string]: number }
  dependency: { [category: string]: number }
  categories: { [category: string]: string }
  exclusions: {
    deferred: { context: string; note: string }[]
    unrepresented: string[]
    unsupported: string[]
    anatomyProblems: number
  }
  /** Result groups by part and property. */
  groups: { part: string; property: string; token?: string; value: string; dependency?: string; side?: string; assignments: number }[]
  /** Figma reports from version 2: how each canonical dimension is covered, and whether coverage is complete. */
  observation?: { complete: boolean; dimensions: { kind: string; id: string; classification: string }[] }
  /** Values checked as a sample, not enumerated (since 6b-4): the coverage kind and results by status, no values. */
  representative?: { coverage: string; results: { [status: string]: number } }
}

/**
 * Whether static evidence exists for one included component and binding that maps it. Separate
 * from evaluation coverage (in the summary), technical outcomes and governance:
 *   available    an engine report, complete as evidence
 *   incomplete   a report whose evidence is incomplete (for example a partial snapshot)
 *   absent       an engine exists or evidence was expected, but none was provided
 *   unsupported  no evidence adapter exists for the pair
 * Absence and unsupported pairs never carry a summary: nothing is verified for them.
 */
export type EvidenceAvailability = "available" | "incomplete" | "absent" | "unsupported"
export interface EvidenceStatus {
  component: string
  binding: string
  platform: "code" | "figma"
  availability: EvidenceAvailability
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
  /** Pattern contracts (Step 6g-0). Additive in dataset version 3: absent in datasets generated before it. */
  patterns?: ProjectedDocument[]
  bindings: ProjectedDocument[]
  /** Mapping indexes (@shadgentic/validation), one per binding owner. */
  mappings: MappingIndex[]
  /** Static parity summaries for documented components and bindings. */
  parity: ParitySummary[]
  /** Evidence availability for every included component–binding pair. */
  evidence: EvidenceStatus[]
  /** Typography foundation recipes (Step 6h-3). Internal audience only, and only when text-style evidence is given. */
  typography?: TypographyFoundation
}

export interface Manifest {
  manifestVersion: "1"
  audience: Audience
  generator: { name: string; version: string }
  datasetDigest: string
  /** Distinct per audience; caches must key on it. */
  cacheKey: string
  documents: DocumentRef[]
  /** Internal manifests only: source inputs. Never present in public output. */
  internal?: { sources: { path: string; sha256: string }[] }
}
