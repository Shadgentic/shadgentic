// Component inventory (docs/specs/component-identity.md). Builds the authoritative inventory from
// the upstream snapshot (inventory/upstream.json), the read-only Figma capture
// (evidence/figma/inventory.pages.json), the classification decisions (inventory/classification.json)
// and the current repository state (contracts, bindings, upstream lock, token sets, parity engines).
// Pure: the caller reads files. Every item must be classified; violations are reported, never guessed.

type Obj = Record<string, any>

export const INVENTORY_VERSION = 1
const KINDS: readonly string[] = ["component", "provider", "pattern"]
const ROLES: readonly string[] = ["root", "part", "pattern-part", "platform-only", "unresolved"]
const BATCH = /^(reference|deferred|6[b-h](-\d+)?)$/
const ID = /^sg\.(component|pattern)(\.[a-z0-9]+(-[a-z0-9]+)*)+$/
const DECISIONS = ["conditionally-approved", "investigate", "security-review", "deferred", "installed"]

export interface InventoryInputs {
  upstream: Obj
  figmaPages: Record<string, { sets: [string, number, string][]; standalone: string[] }>
  classification: Obj
  /** Contract and binding documents of the specification. */
  contracts: Obj[]
  bindings: Obj[]
  lock: Obj
  tokenSets: Obj[]
  /** Whether a static parity engine exists for a component and binding. */
  parity: (component: string, binding: string) => boolean
}

const pascal = (page: string) => page.replace(/\(.*?\)/g, "").replace(/[^A-Za-z0-9]/g, "")

/** Default Figma role: the set or component named after the page is the root; names it prefixes are parts. */
function figmaRole(page: string, name: string, kind: string, overrides: Obj): string | undefined {
  const override = overrides[`${page}/${name}`]
  if (override) return override
  // Case-insensitive: page titles use sentence case ("Chain of Thought"), sets use PascalCase.
  const base = pascal(page).toLowerCase()
  const n = name.toLowerCase()
  if (n === base) return kind === "pattern" ? "pattern-part" : "root"
  if (n.startsWith(base)) return kind === "pattern" ? "pattern-part" : "part"
  return undefined
}

function complexity(entry: Obj, item: Obj | undefined, figma: { sets: number; variants: number } | undefined): string {
  if (entry.complexity) return entry.complexity
  const exports = item?.exports.length ?? 0
  if ((figma?.sets ?? 0) >= 5 || exports >= 9) return "L"
  if (exports >= 3 || (figma?.variants ?? 0) >= 16) return "M"
  return "S"
}

export function buildInventory(input: InventoryInputs): { inventory: Obj; errors: string[] } {
  const errors: string[] = []
  const c = input.classification
  const items = new Map<string, Obj>()
  for (const [source, u] of Object.entries(input.upstream.upstreams as Obj)) for (const it of u.items) items.set(`${source}/${it.name}`, { ...it, source })
  const ids = new Set<string>()
  const figmaPagesUsed = new Map<string, string>()

  // Token counts per component namespace.
  const tokenCounts = new Map<string, number>()
  for (const s of input.tokenSets) for (const t of s.tokens as Obj[]) {
    const p = (t.id as string).split(".")
    if (p[2] === "component") tokenCounts.set(p[3]!, (tokenCounts.get(p[3]!) ?? 0) + 1)
  }
  const contractIds = new Set(input.contracts.map((d) => d.id))
  const mapped = (kind: string, id: string) => input.bindings.filter((b) => b.kind === kind).find((b) => (b.components ?? []).some((x: Obj) => x.use?.contract === id))
  const lockBySource = new Map<string, Obj>()
  for (const u of input.lock.upstreams) for (const f of u.files) lockBySource.set(`${u.id}/${f.source.path}`, f)

  const entries = (c.entries as Obj[]).map((e) => {
    if (!ID.test(e.id)) errors.push(`${e.id}: invalid canonical id`)
    if (ids.has(e.id)) errors.push(`${e.id}: duplicate canonical id`)
    ids.add(e.id)
    if (!KINDS.includes(e.kind)) errors.push(`${e.id}: unknown kind ${e.kind}`)
    if (!BATCH.test(e.batch)) errors.push(`${e.id}: unknown batch ${e.batch}`)
    const item = e.upstream ? items.get(`${e.upstream.source}/${e.upstream.name}`) : undefined
    if (e.upstream && !item) errors.push(`${e.id}: upstream ${e.upstream.source}/${e.upstream.name} is not in the snapshot`)
    if (item) items.delete(`${e.upstream.source}/${e.upstream.name}`)

    // Upstream verification: a lock entry for the exact source path whose content digest agrees.
    const lock = item ? lockBySource.get(`${item.source}/${item.path}`) : undefined
    if (lock && lock.source.sha256 !== item!.sha256) errors.push(`${e.id}: locked source digest differs from the upstream snapshot`)
    const verification = !item ? "not-applicable" : lock?.reproduction?.status === "verified" ? "verified" : "unverified"

    let figma: Obj | null = null
    if (e.figma) {
      const page = input.figmaPages[e.figma.page]
      if (!page) errors.push(`${e.id}: Figma page "${e.figma.page}" is not in the capture`)
      else {
        if (figmaPagesUsed.has(e.figma.page)) errors.push(`${e.id}: Figma page "${e.figma.page}" is already mapped to ${figmaPagesUsed.get(e.figma.page)}`)
        figmaPagesUsed.set(e.figma.page, e.id)
        const sets = page.sets.map(([name, variants, properties]) => ({ name, variants, properties, role: figmaRole(e.figma.page, name, e.kind, c.figmaRoleOverrides) }))
        const standalone = page.standalone.map((name) => ({ name, role: figmaRole(e.figma.page, name, e.kind, c.figmaRoleOverrides) }))
        for (const x of [...sets, ...standalone]) {
          if (!x.role) errors.push(`${e.id}: Figma "${e.figma.page}/${x.name}" has no role (add a classification override)`)
          else if (!ROLES.includes(x.role)) errors.push(`${e.id}: Figma "${e.figma.page}/${x.name}" has unknown role ${x.role}`)
        }
        figma = { page: e.figma.page, sets, standalone, setCount: sets.length, variants: sets.reduce((n, s) => n + s.variants, 0) }
      }
    }
    const tokens = e.tokens ? tokenCounts.get(e.tokens) ?? 0 : 0
    const code = mapped("binding.code", e.id)
    const fig = mapped("binding.figma", e.id)
    return {
      id: e.id,
      kind: e.kind,
      title: e.title,
      batch: e.batch,
      complexity: complexity(e, item, figma ? { sets: figma.setCount, variants: figma.variants } : undefined),
      upstream: item
        ? { source: item.source, path: item.path, sha256: item.sha256, lines: item.lines, exports: item.exports, composes: [...item.composes, ...(item.composesSiblings ?? []).map((s: string) => `ai:${s}`)], packages: item.packages, baseUi: item.baseUi, registryDependencies: item.registryDependencies ?? [] }
        : null,
      figma,
      tokens: { namespace: e.tokens ?? null, count: tokens },
      maturity: {
        inventory: "recorded",
        contract: contractIds.has(e.id) ? "present" : "absent",
        upstream: verification,
        codeBinding: code ? "mapped" : "absent",
        figmaBinding: fig ? "mapped" : e.figma ? "absent" : "not-represented",
        staticEvidence: {
          code: code && input.parity(e.id, code.id) ? "engine" : "none",
          figma: fig && input.parity(e.id, fig.id) ? "engine" : "none",
        },
        // Static evidence coverage as the classification records it (limitations by discrepancy).
        coverage: e.coverage ? { status: e.coverage.status, limitations: e.coverage.limitations } : { status: "unassessed", limitations: [] },
        runtime: "pending",
        accessibility: "unverified",
        publication: "not-authorized",
      },
    }
  })
  for (const k of items.keys()) errors.push(`upstream ${k} has no classification`)
  // A captured page classified as infrastructure (Typography, the foundation: Step 6h-3) is accounted for by
  // that classification; its set and variant counts must match the capture.
  for (const i of c.infrastructure.figma as Obj[]) {
    const page = input.figmaPages[i.page]
    if (!page) continue
    if (figmaPagesUsed.has(i.page)) errors.push(`infrastructure page "${i.page}" is already mapped to ${figmaPagesUsed.get(i.page)}`)
    if (i.sets !== page.sets.length || i.variants !== page.sets.reduce((n, x) => n + x[1], 0)) errors.push(`infrastructure page "${i.page}" records ${i.sets} sets and ${i.variants} variants; the capture has ${page.sets.length} and ${page.sets.reduce((n, x) => n + x[1], 0)}`)
    figmaPagesUsed.set(i.page, `infrastructure (${i.role})`)
  }
  for (const page of Object.keys(input.figmaPages)) if (!figmaPagesUsed.has(page) && !c.unresolvedFigmaPages[page]) errors.push(`Figma page "${page}" is neither mapped nor recorded as unresolved`)
  for (const d of c.discrepancies as Obj[]) for (const id of d.entities) if (!ids.has(id)) errors.push(`${d.id}: unknown entity ${id}`)
  const dscIds = new Set((c.discrepancies as Obj[]).map((d) => d.id))
  for (const e of c.entries as Obj[]) {
    if (e.coverage && !["partial", "representative"].includes(e.coverage.status)) errors.push(`${e.id}: unknown coverage ${e.coverage.status}`)
    for (const id of e.coverage?.limitations ?? []) if (!dscIds.has(id)) errors.push(`${e.id}: coverage limitation ${id} is not a recorded discrepancy`)
  }
  for (const d of c.dependencies as Obj[]) {
    if (!DECISIONS.includes(d.decision)) errors.push(`${d.package}: unknown decision ${d.decision}`)
    for (const id of d.components) if (!ids.has(id)) errors.push(`${d.package}: unknown component ${id}`)
  }

  // Reconciled counts.
  const pages = Object.values(input.figmaPages)
  const count = (pred: (e: Obj) => boolean) => entries.filter(pred).length
  const counts = {
    upstream: Object.fromEntries(Object.entries(input.upstream.upstreams as Obj).map(([k, u]) => [k, u.items.length])),
    canonical: { components: count((e) => e.kind === "component"), providers: count((e) => e.kind === "provider"), patterns: count((e) => e.kind === "pattern") },
    figma: {
      pages: pages.length,
      sets: pages.reduce((n, p) => n + p.sets.length, 0),
      variants: pages.reduce((n, p) => n + p.sets.reduce((m, s) => m + s[1], 0), 0),
      standalone: pages.reduce((n, p) => n + p.standalone.length, 0),
      mappedPages: figmaPagesUsed.size,
      unresolvedPages: Object.keys(c.unresolvedFigmaPages).length,
      infrastructure: c.infrastructure.figma,
    },
    verified: count((e) => e.maturity.upstream === "verified"),
    unverified: count((e) => e.maturity.upstream === "unverified"),
    withContract: count((e) => e.maturity.contract === "present"),
  }
  return {
    inventory: {
      inventoryVersion: INVENTORY_VERSION,
      rules: c.rules,
      sources: {
        upstreams: Object.fromEntries(Object.entries(input.upstream.upstreams as Obj).map(([k, u]) => [k, { repository: u.repository, commit: u.commit, license: u.license, base: u.base, supporting: u.supporting }])),
        figma: c.figmaCapture,
      },
      counts,
      entries,
      unresolvedFigmaPages: c.unresolvedFigmaPages,
      infrastructure: c.infrastructure,
      discrepancies: c.discrepancies,
      dependencies: c.dependencies,
    },
    errors,
  }
}
