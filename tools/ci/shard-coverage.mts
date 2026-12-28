// Specification shard coverage gate. The specification test suite runs as Vitest native shards in
// independent jobs; this proves their union is exactly the suite:
//   - exactly the declared shards reported, each once;
//   - every shard discovered the same tests (runtime collection, `vitest list --no-staticParse`);
//   - every discovered test file ran in exactly one shard, and no undiscovered file ran;
//   - every discovered test case ran exactly once and passed (nothing skipped, failed or added).
// Missing, duplicated, extra, failed or skipped coverage fails.
//   node tools/ci/shard-coverage.mts <count> <dir>
// <dir> holds one directory per shard with shard.json ({ index, total }), discovery.json (vitest list
// --json) and report.json (Vitest's json reporter).
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

export type Discovered = { name: string; file: string }
export type Report = {
  success?: boolean
  startTime?: number
  testResults: { name: string; status: string; startTime?: number; endTime?: number; assertionResults: { ancestorTitles: string[]; title: string; status: string }[] }[]
}
export type Shard = { source: string; shard: { index: number; total: number }; discovery: Discovered[]; report: Report }

// Paths are compared relative to the package, so shards checked out at different paths still agree.
const rel = (file: string) => file.replace(/^.*\/packages\/specification\//, "")
const key = (file: string, name: string) => `${rel(file)} :: ${name}`

function counts(keys: string[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1)
  return m
}

export function coverageFailures(count: number, shards: Shard[]): { failures: string[]; summary: string[] } {
  const failures: string[] = []
  if (!Number.isInteger(count) || count < 1) return { failures: [`invalid shard count ${count}`], summary: [] }
  const indices = shards.map((s) => s.shard.index).sort((a, b) => a - b)
  const expected = Array.from({ length: count }, (_, i) => i + 1)
  if (JSON.stringify(indices) !== JSON.stringify(expected)) failures.push(`shards reported [${indices.join(", ")}], expected [${expected.join(", ")}]`)
  for (const s of shards) if (s.shard.total !== count) failures.push(`${s.source}: shard ${s.shard.index}/${s.shard.total}, expected a total of ${count}`)
  if (!shards.length) return { failures, summary: [] }

  const discovered = shards[0]!.discovery.map((d) => key(d.file, d.name)).sort()
  if (!discovered.length) failures.push("no specification tests were discovered")
  for (const s of shards.slice(1)) if (JSON.stringify(s.discovery.map((d) => key(d.file, d.name)).sort()) !== JSON.stringify(discovered)) failures.push(`${s.source}: discovered different tests than ${shards[0]!.source}`)

  const discoveredFiles = new Set(shards[0]!.discovery.map((d) => rel(d.file)))
  const ranIn = new Map<string, number[]>()
  const ran: string[] = []
  const summary: string[] = []
  for (const s of [...shards].sort((a, b) => a.shard.index - b.shard.index)) {
    if (s.report.success !== true) failures.push(`${s.source}: the Vitest report is not successful`)
    let tests = 0
    let seconds = 0
    for (const f of s.report.testResults) {
      const file = rel(f.name)
      ranIn.set(file, [...(ranIn.get(file) ?? []), s.shard.index])
      if (f.status !== "passed") failures.push(`${file}: ${f.status} in shard ${s.shard.index}`)
      for (const a of f.assertionResults) {
        if (a.status !== "passed") failures.push(`${file} :: ${[...a.ancestorTitles, a.title].join(" > ")}: ${a.status} in shard ${s.shard.index}`)
        ran.push(key(f.name, [...a.ancestorTitles, a.title].join(" > ")))
        tests++
      }
      if (f.startTime !== undefined && f.endTime !== undefined) seconds += (f.endTime - f.startTime) / 1000
    }
    summary.push(`shard ${s.shard.index}/${s.shard.total}: ${s.report.testResults.length} files, ${tests} tests, ${seconds.toFixed(1)} s of file time`)
  }
  for (const file of [...discoveredFiles].sort()) {
    const where = ranIn.get(file) ?? []
    if (where.length !== 1) failures.push(`${file}: ran in ${where.length ? `shards ${where.join(", ")}` : "no shard"}, expected exactly one`)
  }
  for (const file of [...ranIn.keys()].sort()) if (!discoveredFiles.has(file)) failures.push(`${file}: ran but was not discovered`)

  const want = counts(discovered)
  const got = counts(ran)
  for (const [k, n] of want) if (got.get(k) !== n) failures.push(`${k}: ran ${got.get(k) ?? 0} time(s), discovered ${n}`)
  for (const [k, n] of got) if (!want.has(k)) failures.push(`${k}: ran ${n} time(s) but was not discovered`)
  summary.push(`total: ${discoveredFiles.size} files and ${discovered.length} tests discovered; ${ranIn.size} files and ${ran.length} tests ran`)
  return { failures, summary }
}

export function readShards(dir: string): Shard[] {
  const read = (source: string, at: string): Shard => {
    const json = (f: string) => JSON.parse(readFileSync(join(at, f), "utf8"))
    return { source, shard: json("shard.json"), discovery: json("discovery.json"), report: json("report.json") }
  }
  // download-artifact extracts a single matching artifact directly into the directory, without its own subdirectory.
  if (existsSync(join(dir, "shard.json"))) return [read(dir, dir)]
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => read(d.name, join(dir, d.name)))
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let result: ReturnType<typeof coverageFailures>
  try {
    result = coverageFailures(Number(process.argv[2]), readShards(process.argv[3] ?? ""))
  } catch (e) {
    process.stderr.write(`shard results are missing or unreadable: ${(e as Error).message}\n`)
    process.exit(1)
  }
  for (const s of result.summary) process.stdout.write(`${s}\n`)
  for (const f of result.failures) process.stderr.write(`${f}\n`)
  process.stdout.write(result.failures.length ? `Specification shard coverage failed: ${result.failures.length} problem(s)\n` : "Specification shard coverage complete\n")
  process.exit(result.failures.length ? 1 : 0)
}
