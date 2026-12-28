// Platform mapping panels for one component and one binding, from authorized documentation data:
// the binding's public projection, its mapping index entries and its static parity summary.
// Declared mappings and static parity are separate evidence and are never merged into a claim
// of runtime or accessibility conformance. Pure and browser-safe.

type Obj = Record<string, any>

/** Outcome classes. Declarations yield the first group; static parity yields the second. */
export const MAPPING_OUTCOMES = {
  "verified-transformation": { label: "Verified transformation", evidence: "declaration", definition: "The declared transform between canonical and platform values has been verified." },
  approximation: { label: "Approximation", evidence: "declaration", definition: "The mapping is declared lossy in value (fidelity approximation); it needs an approved deviation." },
  unverified: { label: "Unverified", evidence: "declaration", definition: "The mapping is declared but its verification is pending or absent." },
  "not-represented": { label: "Not represented", evidence: "declaration", definition: "The platform declares it has no counterpart for the canonical value." },
  "match-by-reference": { label: "Match by reference", evidence: "static parity", definition: "The platform binds the same token the contract binds." },
  "match-by-value": { label: "Match by value", evidence: "static parity", definition: "The platform value equals the canonical value within tolerance." },
  mismatch: { label: "Mismatch", evidence: "static parity", definition: "The platform value differs from the canonical value beyond tolerance." },
  "unbound-raw": { label: "Unbound raw", evidence: "static parity", definition: "The platform uses a raw value where the contract binds a token." },
} as const
export type MappingOutcome = keyof typeof MAPPING_OUTCOMES

/** Further static parity classes the engines report beside the outcome classes (ADR S4-31). */
export const PARITY_CLASSES: Record<string, string> = {
  inheritance: "The contract inherits; the platform binds a contextual default.",
  unsupported: "The platform cannot express the capability.",
  "approximation-pending": "An approximation whose deviation is not yet approved.",
  "different-reference": "The value matches, but the platform binds a different token.",
  "different-structure": "The platform composes the value from a different structure (for example frame padding and item spacing).",
}

export type MappingGroup = "property" | "state" | "context" | "anatomy" | "token"

export interface MappingRow {
  group: MappingGroup
  /** Canonical references (local to the component, or token ids). */
  canonical: string[]
  platform: string
  platformType?: string
  options?: string[]
  transform: string
  direction?: string
  fidelity?: string
  reversibility?: string
  verification: string
  outcome: MappingOutcome
  deviation?: DeviationView
}

export interface DeviationView {
  id: string
  kind: string
  ref: string
  status: string
  description: string
}

export interface MappingIndexLike {
  entries: Obj[]
  notRepresented: Obj[]
  platformOnly: Obj[]
}

export interface ParityLike {
  component: string
  binding: string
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

export type EvidenceAvailability = "available" | "incomplete" | "absent" | "unsupported"
export interface EvidenceStatusLike {
  component: string
  binding: string
  availability: EvidenceAvailability
  reason: string
}

/** Evidence availability classes (@shadgentic/docs). Only available and incomplete evidence has a summary. */
export const EVIDENCE_AVAILABILITY: Record<EvidenceAvailability, { label: string; definition: string }> = {
  available: { label: "Evidence available", definition: "A static parity report exists and its evidence is complete." },
  incomplete: { label: "Evidence incomplete", definition: "A static parity report exists, but its evidence is incomplete; coverage is not complete." },
  absent: { label: "No evidence", definition: "No static parity evidence was provided. Nothing is verified." },
  unsupported: { label: "No evidence adapter", definition: "No parity engine exists for this component and binding. Nothing is verified." },
}

/** How a canonical dimension is covered by a Figma snapshot (observation scope). */
export const OBSERVATION_CLASSES: Record<string, string> = {
  observed: "Decoded from captured variant options or resolved layers",
  inferred: "Derived from variable modes or boolean slots, not captured one by one",
  simulated: "Shown through a platform-only option standing in for the state",
  fixed: "Held at one value",
  unrepresented: "Not represented in the snapshot",
  unsupported: "Figma cannot express it",
  unverified: "Assumed, not evidenced",
}

export interface MappingPanel {
  binding: { id: string; title: string; platform: "figma" | "code"; framework?: string; version: string; status: string }
  rows: MappingRow[]
  outcomes: Partial<Record<MappingOutcome, number>>
  notRepresented: { ref: string; reason: string; note?: string; deviation?: DeviationView }[]
  platformOnly: { property: string; option?: string; reason?: string; deviation?: DeviationView }[]
  /** Approved and proposed deviations: documented differences, never conformance. */
  deviations: DeviationView[]
  parity: (ParityLike & { totals: { value: number; dependency: number } }) | null
  /** Evidence availability; absent or unsupported evidence never carries a parity summary. */
  evidence: { availability: EvidenceAvailability; reason: string }
}

const local = (ref: string, component: string) => ref.replace(`${component}#`, "")
const groupOf = (target: Obj): MappingGroup =>
  target.token ? "token" : target.prop ? "property" : target.state || target.states ? "state" : target.context ? "context" : "anatomy"
const ORDER: MappingGroup[] = ["property", "state", "context", "anatomy", "token"]

/** A readable platform name: selector transforms show their selector; others keep the index name. */
function platformLabel(e: Obj): string {
  const p = e.transform?.name === "selector" ? (e.transform.params ?? {}) : undefined
  if (!p) return e.platformName
  if (p.pseudo) return `:${p.pseudo}`
  const a = p.aria ?? p.data ?? p.attribute
  return a ? `[${a.name}${a.value !== undefined ? `="${a.value}"` : ""}]` : e.platformName
}

/** Declarations only state fidelity and verification; their outcome never claims a match. */
function declaredOutcome(e: Obj): MappingOutcome {
  if (e.fidelity === "approximation") return "approximation"
  return e.verification === "verified" ? "verified-transformation" : "unverified"
}

export function mappingPanel(input: {
  component: { id: string; document: Obj }
  binding: { id: string; kind: string; version: string; status: string; document: Obj }
  index: MappingIndexLike
  parity?: ParityLike | null
  evidence?: EvidenceStatusLike | null
}): MappingPanel {
  const { component, binding } = input
  const b = binding.document
  const c = ((b.components ?? []) as Obj[]).find((x) => x.use?.contract === component.id) ?? {}
  // Tokens the component binds directly; binding-level deviations and token mappings are shown for those only.
  const componentTokens = new Set(((component.document.tokenBindings ?? []) as Obj[]).map((t) => t.token).filter(Boolean))
  const deviations: DeviationView[] = [...((c.deviations ?? []) as Obj[]), ...((b.deviations ?? []) as Obj[]).filter((d) => componentTokens.has(d.ref))].map((d) => ({
    id: d.id,
    kind: d.kind,
    ref: d.ref,
    status: d.status,
    description: d.description,
  }))
  const deviation = (id: unknown) => deviations.find((d) => d.id === id)

  const rows: MappingRow[] = input.index.entries
    .filter((e) => e.binding === binding.id && (e.refs as string[]).some((r) => r.startsWith(`${component.id}#`) || componentTokens.has(r)))
    .map((e) => ({
      group: groupOf(e.target ?? {}),
      canonical: (e.refs as string[]).map((r) => local(r, component.id)),
      platform: platformLabel(e),
      ...(e.platformProperty ? { platformType: e.platformProperty.type, ...(e.platformProperty.options ? { options: e.platformProperty.options } : {}) } : {}),
      transform: e.transform?.name ?? "—",
      ...(e.direction ? { direction: e.direction } : {}),
      ...(e.fidelity ? { fidelity: e.fidelity } : {}),
      ...(e.reversibility ? { reversibility: e.reversibility } : {}),
      verification: e.verification,
      outcome: declaredOutcome(e),
      ...(deviation(e.deviation) ? { deviation: deviation(e.deviation) } : {}),
    }))
    .sort((x, y) => ORDER.indexOf(x.group) - ORDER.indexOf(y.group) || (x.canonical[0]! < y.canonical[0]! ? -1 : x.canonical[0]! > y.canonical[0]! ? 1 : 0))

  const notRepresented = ((c.notRepresented ?? []) as Obj[]).map((n) => ({
    ref: local(n.ref, component.id),
    reason: n.reason,
    ...(n.note ? { note: n.note } : {}),
    ...(deviation(n.deviation) ? { deviation: deviation(n.deviation) } : {}),
  }))
  const platformOnly = ((c.platformOnly ?? []) as Obj[]).map((p) => ({
    property: p.property,
    ...(p.option !== undefined ? { option: p.option } : {}),
    ...(p.reason ? { reason: p.reason } : {}),
    ...(deviation(p.deviation) ? { deviation: deviation(p.deviation) } : {}),
  }))

  const outcomes: Partial<Record<MappingOutcome, number>> = {}
  for (const r of rows) outcomes[r.outcome] = (outcomes[r.outcome] ?? 0) + 1
  if (notRepresented.length) outcomes["not-represented"] = notRepresented.length

  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, n) => a + n, 0)
  const e = input.evidence && input.evidence.component === component.id && input.evidence.binding === binding.id ? input.evidence : null
  const evidence = e ? { availability: e.availability, reason: e.reason } : { availability: "absent" as const, reason: "no evidence status in the dataset" }
  const withEvidence = evidence.availability === "available" || evidence.availability === "incomplete"
  const p = withEvidence && input.parity && input.parity.component === component.id && input.parity.binding === binding.id ? input.parity : null
  return {
    binding: {
      id: binding.id,
      title: b.title ?? binding.id,
      platform: binding.kind === "binding.figma" ? "figma" : "code",
      ...(b.platform?.framework ? { framework: b.platform.framework } : {}),
      version: binding.version,
      status: binding.status,
    },
    rows,
    outcomes,
    notRepresented,
    platformOnly,
    deviations,
    parity: p ? { ...p, totals: { value: sum(p.value), dependency: sum(p.dependency) } } : null,
    evidence,
  }
}
