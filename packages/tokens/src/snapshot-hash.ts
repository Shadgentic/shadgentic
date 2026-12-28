// The content hash of a Figma file's variables: what the plugin computes from the file it is open in,
// and what Studio computes from the recorded Figma state of the repository's commit. Equal hashes
// mean the file holds exactly what the repository records, without sending the file anywhere.
// One implementation for both (the plugin bundles this module), so they can't drift apart.

/** What the hash covers: collections and variables by name. Anything else a snapshot carries is left out. */
export interface HashableSnapshot {
  collections: readonly { name: string; modes: readonly string[] }[]
  variables: readonly { collection: string; name: string; resolvedType: string; values: Readonly<Record<string, unknown>> }[]
}

const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
// Key order is not meaning (Postgres jsonb reorders keys), and Figma holds numbers, colour channels
// included, as 32-bit floats: the same rules the comparisons in @shadgentic/sync (figma.ts) use.
const canonical = (_: string, v: unknown) => (typeof v === "number" ? Math.fround(v) : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => order(x, y))) : v)

/**
 * The canonical text of a snapshot: collections (name, modes in their order) and variables
 * (collection, name, type, value per mode), sorted by name. No Figma ids, file key, capture time,
 * publishing flag or inferred type: a copy of the same content has the same text.
 */
export function canonicalSnapshot(s: HashableSnapshot): string {
  const collections = s.collections.map((c) => ({ name: c.name, modes: [...c.modes] })).sort((a, b) => order(a.name, b.name))
  const variables = s.variables
    .map((v) => ({ collection: v.collection, name: v.name, resolvedType: v.resolvedType, values: v.values }))
    .sort((a, b) => order(a.collection, b.collection) || order(a.name, b.name))
  return JSON.stringify({ collections, variables }, canonical)
}

/** "sha256:<hex>" of the canonical text, with the platform's SHA-256 (Web Crypto: Figma's panel, Node). */
export async function snapshotHash(s: HashableSnapshot): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalSnapshot(s)))
  return `sha256:${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")}`
}

export const SNAPSHOT_HASH = /^sha256:[0-9a-f]{64}$/
