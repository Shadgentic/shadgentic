// Types of the committed Figma variable snapshot (evidence/figma/variables.snapshot.json).

export type SnapshotValue =
  | { alias: { collection: string; name: string } }
  | { color: { components: [number, number, number]; alpha: number } }
  | { float: number }
  | { string: string }

export interface SnapshotVariable {
  collection: string
  name: string
  resolvedType: "COLOR" | "FLOAT" | "STRING"
  /** Token type inferred by the export tool from scopes and names. */
  inferredType: "color" | "dimension" | "number" | "fontWeight" | "fontFamily" | "string"
  description?: string
  scopes?: string[]
  codeSyntax?: Record<string, string>
  values: Record<string, SnapshotValue>
  hiddenFromPublishing: boolean
  /** Figma variable id and library variable key: distinct identifiers. */
  private: { variableId: string; key: string }
}

export interface SnapshotCollection {
  name: string
  modes: string[]
  defaultMode: string
  private: { id: string }
}

export interface Snapshot {
  snapshotVersion: 2
  capturedAt: string
  completeness: { variables: number; keyRows: number; perCollection: Record<string, number>; hiddenFromPublishing: number }
  source: { tool: string; toolVersion: string; method: string; library: string; rawExportSha256: string; private: { fileKey: string } }
  collections: SnapshotCollection[]
  variables: SnapshotVariable[]
}

/**
 * Figma values agreed through Studio since the snapshot was captured
 * (evidence/figma/agreed-values.json). The snapshot stays the captured evidence; the recorded
 * Figma state is the snapshot with these values applied.
 */
export interface AgreedValues {
  agreedVersion: 1
  /** sha256 of the snapshot the values apply to: a new capture makes them obsolete. */
  snapshotSha256: string
  values: { collection: string; name: string; mode: string; value: SnapshotValue }[]
  /** Variables created in Figma since the capture, as a later read-only export shows them (its sha256 is their evidence). */
  added?: { rawExportSha256: string; variables: SnapshotVariable[] }
  /** Collections whose columns were reordered in Figma since the capture: the same columns in their new order (the first is Figma's default). */
  columns?: { collection: string; modes: string[] }[]
}

/** The recorded Figma state. Throws when the agreed values belong to another capture, add a variable that exists or doesn't fit its collection, name a missing variable or mode, or reorder columns a collection doesn't have. */
export function withAgreedValues(snapshot: Snapshot, snapshotSha256: string, agreed: AgreedValues): Snapshot {
  if (agreed.agreedVersion !== 1) throw new Error("agreed values: unsupported agreedVersion")
  const added = agreed.added?.variables ?? []
  const columns = agreed.columns ?? []
  if (!agreed.values.length && !added.length && !columns.length) return snapshot
  if (agreed.snapshotSha256 !== snapshotSha256) throw new Error("agreed values belong to another snapshot capture")
  const collections = snapshot.collections.map((c) => {
    const order = columns.find((x) => x.collection === c.name)
    if (!order) return c
    if ([...order.modes].sort().join("\u0000") !== [...c.modes].sort().join("\u0000")) throw new Error(`agreed column order for ${c.name} doesn't have the same columns`)
    return { ...c, modes: [...order.modes], defaultMode: order.modes[0]! }
  })
  for (const x of columns) if (!snapshot.collections.some((c) => c.name === x.collection)) throw new Error(`agreed column order for a missing collection, ${x.collection}`)
  const variables = snapshot.variables.map((v) => ({ ...v, values: { ...v.values } }))
  const byKey = new Map(variables.map((v) => [`${v.collection}\u0000${v.name}`, v]))
  for (const v of added) {
    const k = `${v.collection}\u0000${v.name}`
    const modes = snapshot.collections.find((c) => c.name === v.collection)?.modes
    if (byKey.has(k)) throw new Error(`added variable ${v.collection}/${v.name} already exists`)
    if (!modes || Object.keys(v.values).sort().join() !== [...modes].sort().join()) throw new Error(`added variable ${v.collection}/${v.name} doesn't match its collection's modes`)
    const copy = { ...v, values: { ...v.values } }
    variables.push(copy)
    byKey.set(k, copy)
  }
  for (const a of agreed.values) {
    const v = byKey.get(`${a.collection}\u0000${a.name}`)
    if (!v || !(a.mode in v.values)) throw new Error(`agreed value for ${a.collection}/${a.name} (${a.mode}) has no variable or mode in the snapshot`)
    v.values[a.mode] = a.value
  }
  return { ...snapshot, collections, variables }
}
