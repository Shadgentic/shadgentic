// Long-running memory investigation (OI-010). Measurement only: forced garbage collection is
// used here, through --expose-gc, to read the live heap; production code never collects.
//   node --expose-gc scripts/memory.ts [--iterations 30] [--record <name>]
// Each scenario runs in its own fresh process for `iterations` repetitions, sampling RSS and heap
// before collection and the live heap after collection. Heap snapshots of the rotating
// generation scenario compare retained objects by constructor between an early and a late
// iteration.

import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { getHeapStatistics, writeHeapSnapshot } from "node:v8"
import { generateDocs, scanOutput } from "@shadgentic/docs"
import { buildButtonParity } from "@shadgentic/specification/button-parity"
import { loadButtonCode } from "@shadgentic/specification/button-code"
import { loadButtonInputs, parityEvidence, parityProvider } from "@shadgentic/specification/parity-evidence"
import { environment } from "../src/environment.ts"
import { specificationInputs } from "../src/inputs.ts"
import { repo } from "../src/scenarios.ts"

const args = process.argv.slice(2)
const ONLY = args.includes("--scenario") ? Number(args[args.indexOf("--scenario") + 1]) : undefined
const gc = (globalThis as { gc?: () => void }).gc
if (ONLY !== undefined && !gc) throw new Error("scenarios run with node --expose-gc")
const ITERATIONS = Number(args.includes("--iterations") ? args[args.indexOf("--iterations") + 1] : 30)
const MiB = (n: number) => Math.round((n / 1048576) * 10) / 10
const live = () => {
  gc!()
  gc!()
  return process.memoryUsage().heapUsed
}
const spec = join(repo, "packages/specification")

const SCENARIO_COUNT = 6
if (ONLY === undefined) {
  const results = Array.from({ length: SCENARIO_COUNT }, (_, i) => {
    const r = spawnSync(process.execPath, ["--expose-gc", process.argv[1]!, "--scenario", String(i), "--iterations", String(ITERATIONS)], { encoding: "utf8", maxBuffer: 1 << 26 })
    if (r.status !== 0) throw new Error(r.stderr)
    return JSON.parse(r.stdout)
  })
  const out = { startedAt: new Date().toISOString(), environment: environment(repo), heapLimitMiB: MiB(getHeapStatistics().heap_size_limit), iterations: ITERATIONS, results }
  const record = args.includes("--record") ? args[args.indexOf("--record") + 1] : undefined
  const text = JSON.stringify(out, null, 2) + "\n"
  if (record) writeFileSync(join(repo, "docs/benchmarks", `${record}.json`), text)
  process.stdout.write(text)
  process.exit(0)
}

const { inputs } = await specificationInputs()
const evidence = await parityEvidence(spec)
// Distinct but valid inputs: a token description differs, so validation runs are not reused.
const variant = (k: number) => inputs.map((i) => (i.path === "contracts/tokens/radius.json" ? { ...i, content: i.content.replace('"tokens": [', `"description": "variant ${k}",\n  "tokens": [`) } : i))
const variants = [0, 1, 2, 3].map(variant)
const internal = generateDocs(inputs, { audience: "internal", parity: evidence })
if (!internal.ok) throw new Error(internal.errors.join("\n"))
const code = await loadButtonCode(repo)
const buttonInputs = loadButtonInputs(spec)
const cacheDir = mkdtempSync(join(tmpdir(), "sg-memory-cache-"))

const scenarios: [string, (i: number) => unknown | Promise<unknown>][] = [
  ["generate.internal (identical inputs)", () => generateDocs(inputs, { audience: "internal", parity: evidence })],
  ["generate.internal (4 rotating inputs; validation memo evicts)", (i) => generateDocs(variants[i % 4]!, { audience: "internal", parity: evidence })],
  ["parity.code (same code instance)", () => buildButtonParity({ ...buttonInputs, code })],
  ["parity provider, uncached, both pairs (new provider each time)", async () => {
    const p = parityProvider(spec)
    await p.prepare(p.pairs)
  }],
  ["parity provider, warm evidence cache, both pairs", async () => {
    const p = parityProvider(spec, { cache: { dir: cacheDir } })
    await p.prepare(p.pairs)
  }],
  ["leak scan of internal outputs (new sensitive set each time)", () => {
    const sensitive = new Set(internal.sensitive)
    for (const [name, text] of Object.entries(internal.files)) scanOutput(name, text, sensitive)
  }],
]

/** Retained objects by constructor name from a heap snapshot: count and self size. */
function retainedByConstructor(file: string): Map<string, { count: number; bytes: number }> {
  const snap = JSON.parse(readFileSync(file, "utf8")) as { snapshot: { meta: { node_fields: string[]; node_types: [string[]] } }; nodes: number[]; strings: string[] }
  const f = snap.snapshot.meta.node_fields
  const width = f.length
  const [typeAt, nameAt, sizeAt] = [f.indexOf("type"), f.indexOf("name"), f.indexOf("self_size")]
  const types = snap.snapshot.meta.node_types[0]
  const out = new Map<string, { count: number; bytes: number }>()
  for (let i = 0; i < snap.nodes.length; i += width) {
    const type = types[snap.nodes[i + typeAt]!]
    const key = type === "object" ? snap.strings[snap.nodes[i + nameAt]!]! : `(${type})`
    const e = out.get(key) ?? { count: 0, bytes: 0 }
    e.count++
    e.bytes += snap.nodes[i + sizeAt]!
    out.set(key, e)
  }
  return out
}

const results: Record<string, unknown>[] = []
for (const [name, run] of [scenarios[ONLY]!]) {
  process.stderr.write(`memory ${name}\n`)
  const baseline = live()
  const samples: { rss: number; heapUsed: number; liveHeap: number }[] = []
  let snapshots: string[] = []
  for (let i = 0; i < ITERATIONS; i++) {
    await run(i)
    const rss = process.memoryUsage().rss
    const heapUsed = process.memoryUsage().heapUsed
    samples.push({ rss, heapUsed, liveHeap: live() })
    if (name.includes("rotating") && (i === 3 || i === ITERATIONS - 1)) snapshots.push(writeHeapSnapshot(join(tmpdir(), `sg-memory-${i}.heapsnapshot`)))
  }
  // Live-heap trend over the second half: least-squares slope per iteration.
  const tail = samples.slice(Math.floor(ITERATIONS / 2))
  const xs = tail.map((_, i) => i)
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
  const [mx, my] = [mean(xs), mean(tail.map((s) => s.liveHeap))]
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (tail[i]!.liveHeap - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0)
  let retained: unknown
  if (snapshots.length === 2) {
    const [early, late] = snapshots.map(retainedByConstructor)
    retained = [...late!]
      .map(([k, v]) => ({ constructor: k, count: v.count - (early!.get(k)?.count ?? 0), bytes: v.bytes - (early!.get(k)?.bytes ?? 0) }))
      .filter((d) => Math.abs(d.bytes) > 64 * 1024)
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 12)
    for (const s of snapshots) rmSync(s, { force: true })
    snapshots = []
  }
  results.push({
    scenario: name,
    iterations: ITERATIONS,
    baselineLiveHeapMiB: MiB(baseline),
    liveHeapMiB: { first: MiB(samples[0]!.liveHeap), last: MiB(samples.at(-1)!.liveHeap), max: MiB(Math.max(...samples.map((s) => s.liveHeap))) },
    liveHeapSlopeKiBPerIteration: Math.round((slope / 1024) * 10) / 10,
    heapUsedBeforeCollectionMiB: { max: MiB(Math.max(...samples.map((s) => s.heapUsed))) },
    rssMiB: { first: MiB(samples[0]!.rss), last: MiB(samples.at(-1)!.rss), max: MiB(Math.max(...samples.map((s) => s.rss))) },
    ...(retained ? { retainedDeltaByConstructor: retained } : {}),
  })
}
rmSync(cacheDir, { recursive: true, force: true })
process.stdout.write(JSON.stringify({ ...results[0], peakRssMiB: MiB(process.resourceUsage().maxRSS * 1024) }) + "\n")
