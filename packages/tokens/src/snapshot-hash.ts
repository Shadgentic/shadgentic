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

/**
 * "sha256:<hex>" of the canonical text: the platform's SHA-256 (Web Crypto) where there is one, and the
 * same digest computed here where there isn't. Figma's plugin panel is a sandboxed `data:` page, which
 * browsers don't treat as a secure context, so `crypto.subtle` is undefined there (plugin 0.4.9's minute
 * check failed on it every time).
 */
export async function snapshotHash(s: HashableSnapshot): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalSnapshot(s))
  const subtle = globalThis.crypto?.subtle
  const digest = subtle ? new Uint8Array(await subtle.digest("SHA-256", bytes)) : sha256(bytes)
  return `sha256:${[...digest].map((b) => b.toString(16).padStart(2, "0")).join("")}`
}

// SHA-256 (FIPS 180-4), for platforms without Web Crypto; tested against Node's digest.
const K = Uint32Array.from([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

export function sha256(data: Uint8Array): Uint8Array {
  // Padding: a 1 bit, zeros, then the length in bits as a 64-bit big-endian number, to a multiple of 64 bytes.
  const length = Math.ceil((data.length + 9) / 64) * 64
  const m = new Uint8Array(length)
  m.set(data)
  m[data.length] = 0x80
  const view = new DataView(m.buffer)
  view.setUint32(length - 8, Math.floor(data.length / 0x20000000))
  view.setUint32(length - 4, (data.length * 8) >>> 0)
  const h = Uint32Array.from([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19])
  const w = new Uint32Array(64)
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n))
  for (let at = 0; at < length; at += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(at + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3)
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10)
      w[i] = w[i - 16]! + s0 + w[i - 7]! + s1
    }
    let [a, b, c, d, e, f, g, k] = h as unknown as number[]
    for (let i = 0; i < 64; i++) {
      const t1 = (k! + (rotr(e!, 6) ^ rotr(e!, 11) ^ rotr(e!, 25)) + ((e! & f!) ^ (~e! & g!)) + K[i]! + w[i]!) >>> 0
      const t2 = ((rotr(a!, 2) ^ rotr(a!, 13) ^ rotr(a!, 22)) + ((a! & b!) ^ (a! & c!) ^ (b! & c!))) >>> 0
      k = g
      g = f
      f = e
      e = (d! + t1) >>> 0
      d = c
      c = b
      b = a
      a = (t1 + t2) >>> 0
    }
    ;[a, b, c, d, e, f, g, k].forEach((x, i) => (h[i] = h[i]! + x!))
  }
  const out = new Uint8Array(32)
  const outView = new DataView(out.buffer)
  h.forEach((x, i) => outView.setUint32(i * 4, x))
  return out
}

export const SNAPSHOT_HASH = /^sha256:[0-9a-f]{64}$/
