// Local, private, content-addressed cache of raw technical evidence (docs/specs/evidence-cache.md).
// An entry stores its complete key manifest, the payload and the payload digest. It is reused only
// when the format, the key, the manifest, the payload digest and the payload schema all check out;
// anything else is rejected and recomputed. Writes are atomic (temporary file, then rename), so
// concurrent writers and interrupted writes never leave a readable partial entry. Never shared or
// remote; never holds governance or authorization conclusions.

import { createHash, randomBytes } from "node:crypto"
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs"
import { join } from "node:path"

export const CACHE_FORMAT = 1
/**
 * Default storage budget. Measured Button entries are 39 KB (code) and 31 KB (Figma); 112
 * canonical components on two platforms, at up to four times Button's entry size, need about
 * 31 MB per generation, so 64 MiB keeps two complete generations (docs/specs/evidence-cache.md).
 */
export const DEFAULT_BUDGET_BYTES = 64 * 1024 * 1024
/** Temporary files older than this are leftovers of interrupted writes and are removed. */
const STALE_TEMPORARY_MS = 10 * 60 * 1000

export type Manifest = { [key: string]: unknown }

/** Canonical JSON (sorted object keys), so equal manifests and payloads always hash equally. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v))
}
export const sha256 = (text: string | Uint8Array) => createHash("sha256").update(text).digest("hex")
export const keyOf = (manifest: Manifest) => sha256(canonicalJson(manifest))

export interface CacheTimings {
  readMs: number
  verifyMs: number
  parseMs: number
}

export type Lookup<T> = { hit: true; payload: T } | { hit: false; reason: "absent" | "corrupt" | "format" | "key" | "manifest" | "digest" | "schema" }

export interface EvidenceCacheOptions {
  /** Storage budget in bytes for all entries; least recently used entries are removed first. */
  budgetBytes?: number
}

export interface EvidenceCache {
  readonly dir: string
  get<T>(manifest: Manifest, isPayload: (p: unknown) => p is T, timings?: CacheTimings): Lookup<T>
  set(manifest: Manifest, payload: unknown): void
}

export function evidenceCache(dir: string, options: EvidenceCacheOptions = {}): EvidenceCache {
  const budget = options.budgetBytes ?? DEFAULT_BUDGET_BYTES
  if (!Number.isSafeInteger(budget) || budget < 0) throw new Error(`Invalid evidence cache budget ${budget}.`)
  const file = (key: string) => join(dir, `${key}.json`)
  const now = () => performance.now()
  return {
    dir,
    get<T>(manifest: Manifest, isPayload: (p: unknown) => p is T, timings?: CacheTimings): Lookup<T> {
      const key = keyOf(manifest)
      let t = now()
      let text: string
      try {
        text = readFileSync(file(key), "utf8")
      } catch {
        return { hit: false, reason: "absent" }
      }
      if (timings) timings.readMs += now() - t
      t = now()
      let entry: { cacheFormat?: unknown; key?: unknown; manifest?: unknown; payloadDigest?: unknown; payload?: string }
      try {
        entry = JSON.parse(text)
      } catch {
        return { hit: false, reason: "corrupt" }
      }
      if (timings) timings.parseMs += now() - t
      t = now()
      const result = ((): Lookup<T> => {
        if (entry.cacheFormat !== CACHE_FORMAT) return { hit: false, reason: "format" }
        if (entry.key !== key) return { hit: false, reason: "key" }
        if (canonicalJson(entry.manifest) !== canonicalJson(manifest)) return { hit: false, reason: "manifest" }
        if (typeof entry.payload !== "string" || entry.payloadDigest !== sha256(entry.payload)) return { hit: false, reason: "digest" }
        let payload: unknown
        try {
          payload = JSON.parse(entry.payload)
        } catch {
          return { hit: false, reason: "corrupt" }
        }
        return isPayload(payload) ? { hit: true, payload } : { hit: false, reason: "schema" }
      })()
      if (timings) timings.verifyMs += now() - t
      // Most recently used: keep this entry through retention.
      if (result.hit) {
        try {
          const d = new Date()
          utimesSync(file(key), d, d)
        } catch {}
      }
      return result
    },
    set(manifest: Manifest, payload: unknown): void {
      const key = keyOf(manifest)
      // The payload is stored as its exact serialized text, so its digest covers what is reused.
      const text = JSON.stringify(payload)
      const entry = JSON.stringify({ cacheFormat: CACHE_FORMAT, key, manifest, payloadDigest: sha256(text), payload: text })
      mkdirSync(dir, { recursive: true })
      const temporary = join(dir, `.${key}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`)
      writeFileSync(temporary, entry)
      renameSync(temporary, file(key))
      retain(dir, budget, file(key))
    },
  }
}

/**
 * Keeps the most recently used entries within the budget and drops stale temporary files. The
 * entry just written is always kept, even alone over budget. Removing an entry only causes a
 * later miss and recomputation, never a different result.
 */
function retain(dir: string, budget: number, written: string) {
  const entries: { path: string; mtime: number; size: number }[] = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    let mtime: number, size: number
    try {
      ;({ mtimeMs: mtime, size } = statSync(path))
    } catch {
      continue
    }
    if (name.endsWith(".tmp")) {
      if (Date.now() - mtime > STALE_TEMPORARY_MS) rmSync(path, { force: true })
    } else if (name.endsWith(".json")) entries.push({ path, mtime, size })
  }
  entries.sort((a, b) => Number(b.path === written) - Number(a.path === written) || b.mtime - a.mtime || (a.path < b.path ? -1 : 1))
  let used = 0
  for (const [i, e] of entries.entries()) {
    used += e.size
    if (i > 0 && used > budget) rmSync(e.path, { force: true })
  }
}
