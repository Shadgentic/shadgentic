// Benchmark scenarios. Each prepares its inputs outside the timed region and returns the
// operation to time; the operation calls production code unchanged.

import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { generateDocs, scanOutput } from "@shadgentic/docs"
import { loadButtonInputs } from "@shadgentic/specification/parity-evidence"
import { createLeakMatcher, findLeaks, mappingIndexFromRun, runValidation, type InputDocument } from "@shadgentic/validation"
import { findLeaksOracle } from "../../validation/test/leak-oracle.ts"
import { SHAPES, syntheticComponents, syntheticTokenSets, syntheticTokenVolume, type Shape } from "./synthetic.ts"
import { specificationInputs } from "./inputs.ts"

export const repo = fileURLToPath(new URL("../../..", import.meta.url))
const spec = join(repo, "packages/specification")

type Prepared = { run: () => unknown | Promise<unknown>; describe?: () => Record<string, unknown> }

export const SCENARIOS: Record<string, () => Promise<Prepared>> = {
  "validation.full": async () => {
    const { inputs } = await specificationInputs()
    return { run: () => runValidation(inputs) }
  },
  "parity.code": async () => {
    const { buildButtonParity } = await import("@shadgentic/specification/button-parity")
    const { loadButtonCode } = await import("@shadgentic/specification/button-code")
    const inputs = loadButtonInputs(spec)
    const code = await loadButtonCode(repo)
    const counts = () => {
      const stats = { requests: 0, evaluations: 0, assignments: 0, comparisons: 0, uniqueComparisons: 0 }
      buildButtonParity({ ...inputs, code }, { stats })
      return { cssRequests: stats.requests, cssEvaluations: stats.evaluations, comparisons: stats.comparisons, uniqueComparisons: stats.uniqueComparisons }
    }
    return { run: () => buildButtonParity({ ...inputs, code }), describe: counts }
  },
  // Both Button pairs through the provider with the evidence cache: warm (entries present) and
  // cold (empty cache, engines run and entries are written).
  "parity.cached-warm": async () => {
    const { parityProvider } = await import("@shadgentic/specification/parity-evidence")
    const dir = mkdtempSync(join(tmpdir(), "sg-bench-cache-"))
    const once = async (timings?: unknown[]) => {
      const p = parityProvider(spec, { cache: { dir }, timings: timings as never })
      await p.prepare(p.pairs)
    }
    await once()
    const timings: Record<string, number | string | boolean>[] = []
    await once(timings)
    const entries = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => statSync(join(dir, f)).size)
    return { run: () => once(), describe: () => ({ cache: { entries: entries.length, entryBytes: entries, totalBytes: entries.reduce((a, b) => a + b, 0) }, phases: timings }) }
  },
  "parity.cached-cold": async () => {
    const { parityProvider } = await import("@shadgentic/specification/parity-evidence")
    return {
      run: async () => {
        const dir = mkdtempSync(join(tmpdir(), "sg-bench-cache-"))
        const p = parityProvider(spec, { cache: { dir } })
        await p.prepare(p.pairs)
        rmSync(dir, { recursive: true, force: true })
      },
    }
  },
  "parity.code-reference": async () => {
    const { buildButtonParity } = await import("@shadgentic/specification/button-parity")
    const { loadButtonCode } = await import("@shadgentic/specification/button-code")
    const inputs = loadButtonInputs(spec)
    const code = await loadButtonCode(repo)
    return { run: () => buildButtonParity({ ...inputs, code }, { memoize: false }) }
  },
  "parity.figma": async () => {
    const { buildFigmaButtonParity } = await import("@shadgentic/specification/figma-button")
    const inputs = loadButtonInputs(spec)
    return { run: () => buildFigmaButtonParity(inputs) }
  },
  "generate.public": async () => {
    const { inputs, parity } = await specificationInputs(true)
    return { run: () => generateDocs(inputs, { audience: "public", parity }) }
  },
  "generate.internal": async () => {
    const { inputs, parity } = await specificationInputs(true)
    return { run: () => generateDocs(inputs, { audience: "internal", parity }), describe: () => outputBytes(generateDocs(inputs, { audience: "internal", parity })) }
  },
  "leak-scan.internal": async () => {
    const { inputs, parity } = await specificationInputs(true)
    const r = generateDocs(inputs, { audience: "internal", parity })
    if (!r.ok) throw new Error(r.errors.join("\n"))
    return { run: () => Object.entries(r.files).flatMap(([n, t]) => scanOutput(n, t, r.sensitive)) }
  },
  "leak-matcher.build": async () => {
    const { inputs } = await specificationInputs()
    const { sensitive } = runValidation(inputs)
    return { run: () => createLeakMatcher(sensitive), describe: () => ({ patterns: sensitive.size, states: createLeakMatcher(sensitive).states }) }
  },
  // Worst case: many overlapping patterns that never complete, over long strings that keep
  // every partial match alive. Both implementations must examine every position.
  "leak-scan.adversarial": async () => {
    const { node, sensitive } = adversarial()
    return { run: () => findLeaks(node, sensitive) }
  },
  "leak-scan.adversarial-oracle": async () => {
    const { node, sensitive } = adversarial()
    return { run: () => findLeaksOracle(node, sensitive) }
  },
  "mapping-index.internal": async () => {
    const { inputs } = await specificationInputs()
    const run = runValidation(inputs)
    return { run: () => mappingIndexFromRun(run, { owner: "shadgentic:sg", audience: "internal" }) }
  },
}

/** 200 patterns `a{7..206}b` and 50 strings of 2,000 `a`: no match, maximal overlap. */
function adversarial() {
  const sensitive = new Set(Array.from({ length: 200 }, (_, k) => "a".repeat(k + 7) + "b"))
  return { sensitive, node: Array.from({ length: 50 }, () => "a".repeat(2000)) }
}

const outputBytes = (r: ReturnType<typeof generateDocs>) => ({ outputBytes: r.ok ? Object.values(r.files).reduce((n, t) => n + Buffer.byteLength(t), 0) : -1 })

/** A scaling point: the specification plus synthetic components of one shape, or token-set copies. */
export async function scalingInputs(kind: Shape | "token-sets" | "token-volume", n: number): Promise<InputDocument[]> {
  const { inputs } = await specificationInputs()
  const extra = kind === "token-volume" ? syntheticTokenVolume(inputs, n) : kind === "token-sets" ? syntheticTokenSets(inputs, n) : syntheticComponents(inputs, kind, n)
  return [...inputs, ...extra]
}

export const SCALING_KINDS = [...SHAPES, "token-sets", "token-volume"] as const
