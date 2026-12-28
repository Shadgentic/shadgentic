// The specification inputs both CLIs read: contracts and bindings, plus a static parity provider
// over the existing engines, prepared for exactly the pairs this audience's output publishes.
// Raw parity evidence comes from the local evidence cache when a valid entry exists
// (docs/specs/evidence-cache.md); `--no-cache` or SHADGENTIC_NO_CACHE=1 bypasses every cache
// read and write. Never from report files.

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { parityProvider } from "@shadgentic/specification/parity-evidence"
import type { InputDocument } from "@shadgentic/validation"
import { parityPairs, type Audience, type TextStyleCapture } from "../src/index.ts"

export const root = fileURLToPath(new URL("..", import.meta.url))
export const spec = join(root, "../specification")

/** The local, private, gitignored evidence cache (never shared or remote). */
export const EVIDENCE_CACHE = join(root, "../../node_modules/.cache/shadgentic/evidence")
export const cacheDisabled = (argv: readonly string[] = process.argv) => argv.includes("--no-cache") || process.env.SHADGENTIC_NO_CACHE === "1"
/** Optional storage budget in MiB (SHADGENTIC_EVIDENCE_CACHE_MB); the cache's default otherwise. */
export function cacheBudget(env: NodeJS.ProcessEnv = process.env): { budgetBytes?: number } {
  const v = env.SHADGENTIC_EVIDENCE_CACHE_MB
  if (v === undefined || v === "") return {}
  if (!/^\d+$/.test(v)) throw new Error(`SHADGENTIC_EVIDENCE_CACHE_MB must be a whole number of MiB, not "${v}".`)
  return { budgetBytes: Number(v) * 1024 * 1024 }
}

export async function specificationInputs(audience: Audience = "public") {
  const read = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n)
      return statSync(p).isDirectory() ? read(p) : n.endsWith(".json") ? [p] : []
    })
  const inputs: InputDocument[] = ["contracts", "bindings"]
    .flatMap((d) => read(join(spec, d)))
    .sort()
    .map((p) => ({ path: relative(spec, p).split("\\").join("/"), content: readFileSync(p, "utf8") }))
  const parity = parityProvider(spec, { cache: cacheDisabled() ? false : { dir: EVIDENCE_CACHE, ...cacheBudget() } })
  await parity.prepare(parityPairs(inputs, { audience, supports: parity.supports }))
  return { inputs, parity, typography: textStyles() }
}

/** The committed Figma text-style capture behind the internal Typography recipes (Step 6h-3). */
export const textStyles = (): TextStyleCapture => JSON.parse(readFileSync(join(spec, "evidence/figma/text-styles.snapshot.json"), "utf8"))
