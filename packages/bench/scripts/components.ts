// Per-component evidence cost (OI-018). Measurement only: it calls production code unchanged and
// writes only its own result file.
//   node scripts/components.ts [--runs N] [--out <file>]
// Each run is a fresh process (`--child`) that measures, for every registered component:
//   - direct engine calls: code loading, the code report (first call, further calls, the
//     uncached reference path) with its evaluation counts, and the Figma report;
//   - the evidence provider with an empty cache (cold: key, dependency analysis, evaluation and
//     write per pair) and again with the filled cache (warm: key, read, parse and verify);
//   - cache entry sizes per pair.
// The first component in a process also pays engine warm-up (module loading, the Tailwind
// compiler); "cold" calls of later components run on a warm engine.

import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { environment } from "../src/environment.ts"
import { repo } from "../src/scenarios.ts"
import { summarize } from "../src/stats.ts"

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const spec = join(repo, "packages/specification")
const now = () => performance.now()
type Obj = Record<string, any>

async function child() {
  const { EVIDENCE_REGISTRY, parityProvider } = await import("@shadgentic/specification/parity-evidence")
  const shared = await import(join(spec, "src/components/shared.ts"))
  const names = [...new Set(EVIDENCE_REGISTRY.adapters.map((a: Obj) => (a.component as string).replace("sg.component.", "")))].filter((n) => n !== "button")
  const camel = (n: string) => n.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
  const direct: Obj = {}
  // Button has its own engines (button-parity, figma-button); the provider covers it below.
  for (const name of names) {
    const m = await import(join(spec, `src/components/${name}.ts`))
    const C = camel(name)
    const load = m[`load${C[0]!.toUpperCase()}${C.slice(1)}Code`]
    const codeReport = m[`${C}CodeReport`]
    const figmaReport = m[`${C}FigmaReport`]
    if (!load || !codeReport) throw new Error(`${name}: adapter functions not found by convention`)
    let t = now()
    const code = await load(repo)
    const loadMs = now() - t
    const inputs = figmaReport ? shared.loadComponentInputs(spec, name) : shared.loadCodeInputs(spec, name)
    const stats = { requests: 0, evaluations: 0, assignments: 0, comparisons: 0, uniqueComparisons: 0 }
    t = now()
    const report = codeReport(inputs, code, { stats })
    const codeFirstMs = now() - t
    const codeWarmMs: number[] = []
    for (let i = 0; i < 2; i++) {
      t = now()
      codeReport(inputs, code)
      codeWarmMs.push(now() - t)
    }
    t = now()
    codeReport(inputs, code, { memoize: false })
    const codeUncachedMs = now() - t
    const figma: Obj = {}
    if (figmaReport) {
      t = now()
      const f = figmaReport(inputs)
      figma.firstMs = now() - t
      t = now()
      figmaReport(inputs)
      figma.warmMs = now() - t
      figma.observations = f.coverage?.observations
      figma.comparisons = f.coverage?.comparisons
      figma.variants = f.coverage?.variants
    }
    direct[name] = {
      loadMs,
      code: {
        firstMs: codeFirstMs,
        warmMs: Math.min(...codeWarmMs),
        uncachedMs: codeUncachedMs,
        assignments: report.coverage?.assignments,
        comparisons: report.coverage?.comparisons,
        representative: Array.isArray(report.representative?.values) ? report.representative.values.length : 0,
        fixedProps: report.fixedProps?.length ?? 0,
        cssRequests: stats.requests,
        cssEvaluations: stats.evaluations,
        uniqueComparisons: stats.uniqueComparisons,
      },
      figma,
    }
  }
  // Provider: an empty cache (cold), then the same cache (warm).
  const dir = mkdtempSync(join(tmpdir(), "sg-bench-components-"))
  const pass = async () => {
    const timings: Obj[] = []
    const p = parityProvider(spec, { cache: { dir }, timings: timings as never })
    const t = now()
    await p.prepare(p.pairs)
    return { totalMs: now() - t, pairs: p.pairs.map((pair: Obj, i: number) => ({ ...pair, ...timings[i] })) }
  }
  const cold = await pass()
  const warm = await pass()
  const entries: Obj = {}
  for (const f of readdirSync(dir)) {
    const j = JSON.parse(readFileSync(join(dir, f), "utf8"))
    entries[j.manifest.kind] = statSync(join(dir, f)).size
  }
  rmSync(dir, { recursive: true, force: true })
  process.stdout.write(JSON.stringify({ direct, cold, warm, entries, maxRssBytes: process.resourceUsage().maxRSS * 1024 }) + "\n")
}

if (args.includes("--child")) {
  await child()
} else {
  const runs = Number(opt("--runs", "3"))
  const results: Obj[] = []
  for (let i = 0; i < runs; i++) {
    process.stderr.write(`run ${i + 1}/${runs}\n`)
    const r = spawnSync(process.execPath, [join(repo, "packages/bench/scripts/components.ts"), "--child"], { cwd: join(repo, "packages/bench"), encoding: "utf8", maxBuffer: 1 << 28 })
    if (r.status !== 0) throw new Error(r.stderr)
    results.push(JSON.parse(r.stdout.trim().split("\n").at(-1)!))
  }
  const med = (xs: number[]) => summarize(xs)
  const names = Object.keys(results[0]!.direct)
  const kinds = Object.keys(results[0]!.entries)
  const pairOf = (run: Obj, phase: "cold" | "warm", kind: string) => run[phase].pairs.find((p: Obj) => kind === `${p.component.replace("sg.component.", "")}-${p.binding.includes("figma") ? "figma-parity" : "code-parity-core"}`)
  const out = {
    harness: { name: "@shadgentic/bench components", runs },
    startedAt: new Date().toISOString(),
    environment: environment(repo),
    components: Object.fromEntries(names.map((n) => {
      const d = results.map((r) => r.direct[n])
      const first = d[0]
      return [n, {
        loadMs: med(d.map((x) => x.loadMs)),
        code: { ...Object.fromEntries(["assignments", "comparisons", "representative", "fixedProps", "cssRequests", "cssEvaluations", "uniqueComparisons"].map((k) => [k, first.code[k]])), firstMs: med(d.map((x) => x.code.firstMs)), warmMs: med(d.map((x) => x.code.warmMs)), uncachedMs: med(d.map((x) => x.code.uncachedMs)) },
        figma: first.figma.firstMs === undefined ? null : { observations: first.figma.observations, comparisons: first.figma.comparisons, variants: first.figma.variants, firstMs: med(d.map((x) => x.figma.firstMs)), warmMs: med(d.map((x) => x.figma.warmMs)) },
      }]
    })),
    provider: {
      coldTotalMs: med(results.map((r) => r.cold.totalMs)),
      warmTotalMs: med(results.map((r) => r.warm.totalMs)),
      pairs: Object.fromEntries(kinds.map((k) => {
        const c = results.map((r) => pairOf(r, "cold", k)).filter(Boolean)
        const w = results.map((r) => pairOf(r, "warm", k)).filter(Boolean)
        const sum = (x: Obj) => x.dependencyMs + x.keyMs + x.readMs + x.verifyMs + x.parseMs + x.evaluateMs + x.writeMs
        return [k, {
          entryBytes: results[0]!.entries[k],
          cold: c.length ? { totalMs: med(c.map(sum)), evaluateMs: med(c.map((x) => x.evaluateMs)), keyMs: med(c.map((x) => x.keyMs)), dependencyMs: med(c.map((x) => x.dependencyMs)), writeMs: med(c.map((x) => x.writeMs)) } : null,
          warm: w.length ? { totalMs: med(w.map(sum)), keyMs: med(w.map((x) => x.keyMs)), dependencyMs: med(w.map((x) => x.dependencyMs)), readMs: med(w.map((x) => x.readMs)), parseMs: med(w.map((x) => x.parseMs)), verifyMs: med(w.map((x) => x.verifyMs)), hit: w.every((x) => x.hit) } : null,
        }]
      })),
    },
    maxRssBytes: med(results.map((r) => r.maxRssBytes)),
    raw: results,
  }
  const file = opt("--out", join(repo, "packages/bench/results", `components-${out.startedAt.replaceAll(":", "-")}.json`))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(out, null, 2) + "\n")
  process.stderr.write(`wrote ${file}\n`)
}
