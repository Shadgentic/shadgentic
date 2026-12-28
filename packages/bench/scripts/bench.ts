// Benchmark harness (docs/benchmarks/README.md). Measurement only: it never changes production
// outputs, caches or CI results.
//   node scripts/bench.ts [--quick] [--only <prefix>] [--cold N] [--warm N] [--cli N]
//                         [--scale 1,8,32] [--scale-repeats N] [--ci-run <id>]
//                         [--out <file>] [--record <name>]
// Results go to packages/bench/results/ (untracked) unless --record writes the reviewed
// baseline to docs/benchmarks/<name>.{json,md}.

import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { environment } from "../src/environment.ts"
import { SCALING_KINDS, SCENARIOS, repo } from "../src/scenarios.ts"
import { summarize } from "../src/stats.ts"

const args = process.argv.slice(2)
const opt = (n: string, d: string) => (args.includes(n) ? args[args.indexOf(n) + 1]! : d)
const quick = args.includes("--quick")
const COLD = Number(opt("--cold", quick ? "2" : "5"))
const WARM = Number(opt("--warm", quick ? "2" : "5"))
const CLI = Number(opt("--cli", quick ? "1" : "5"))
const SCALE = opt("--scale", quick ? "1,4" : "1,8,32,128").split(",").map(Number)
/** Token-volume factors: every token set copied so the token count is multiplied (x1 is the specification). */
const VOLUME = opt("--volume", quick ? "1,2" : "1,2,4").split(",").map(Number)
const SCALE_REPEATS = Number(opt("--scale-repeats", quick ? "1" : "3"))
const only = opt("--only", "")
const selected = (name: string) => name.startsWith(only)
const log = (s: string) => process.stderr.write(s + "\n")
const bench = join(repo, "packages/bench")

function child(argv: string[]) {
  const r = spawnSync(process.execPath, [join(bench, "scripts/scenario.ts"), ...argv], { cwd: bench, encoding: "utf8", maxBuffer: 1 << 26 })
  if (r.status !== 0) throw new Error(`scenario ${argv.join(" ")} failed:\n${r.stderr}`)
  return JSON.parse(r.stdout.trim().split("\n").at(-1)!)
}

/** Peak RSS of a command, from the platform's time(1). */
function timed(cmd: string[]) {
  const linux = process.platform === "linux"
  const start = performance.now()
  const r = spawnSync("/usr/bin/time", [linux ? "-v" : "-l", ...cmd], { cwd: repo, encoding: "utf8", env: { ...process.env }, maxBuffer: 1 << 26 })
  const wallMs = performance.now() - start
  const m = linux ? r.stderr.match(/Maximum resident set size \(kbytes\): (\d+)/) : r.stderr.match(/(\d+)\s+maximum resident set size/)
  return { wallMs, exit: r.status, maxRssBytes: m ? Number(m[1]) * (linux ? 1024 : 1) : null }
}

const size = (p: string): number => (!existsSync(p) ? 0 : statSync(p).isDirectory() ? readdirSync(p).reduce((n, c) => n + size(join(p, c)), 0) : statSync(p).size)

const results: Record<string, unknown> = { harness: { name: "@shadgentic/bench", version: "0.1.0", options: { COLD, WARM, CLI, SCALE, VOLUME, SCALE_REPEATS, quick } }, startedAt: new Date().toISOString(), environment: environment(repo) }

// In-process scenarios: COLD fresh processes, each with WARM further runs.
const scenarios: Record<string, unknown> = {}
for (const name of Object.keys(SCENARIOS).filter(selected)) {
  log(`scenario ${name}`)
  const runs = Array.from({ length: COLD }, () => child([name, String(WARM)]))
  scenarios[name] = {
    coldMs: summarize(runs.map((r) => r.coldMs)),
    warmMs: WARM ? summarize(runs.flatMap((r) => r.warmMs)) : null,
    setupMs: summarize(runs.map((r) => r.setupMs)),
    peakRssBytes: summarize(runs.map((r) => r.maxRssBytes)),
    ...(runs[0].outputBytes !== undefined ? { outputBytes: runs[0].outputBytes } : {}),
    ...(runs[0].states !== undefined ? { patterns: runs[0].patterns, states: runs[0].states } : {}),
    ...(runs[0].cache !== undefined ? { cache: runs[0].cache, phases: runs[0].phases } : {}),
    ...(runs[0].cssRequests !== undefined ? { counts: { cssRequests: runs[0].cssRequests, cssEvaluations: runs[0].cssEvaluations, comparisons: runs[0].comparisons, uniqueComparisons: runs[0].uniqueComparisons } } : {}),
  }
}
results.scenarios = scenarios

// Command-line entry points, each in a fresh process. Internal output is local only.
const commands: Record<string, string[]> = {
  "cli.docs-generate": [process.execPath, "packages/docs/scripts/generate.ts"],
  "cli.docs-check": [process.execPath, "packages/docs/scripts/generate.ts", "--check"],
  ...(process.env.CI ? {} : { "cli.docs-generate-internal": [process.execPath, "packages/docs/scripts/generate.ts", "--audience", "internal"] }),
  "cli.release-dry-run": [process.execPath, "packages/docs/scripts/release.ts", "--version", "0.0.0-bench"],
  "cli.website-build": ["pnpm", "--silent", "--filter", "@shadgentic/website", "build"],
  "cli.button-report (memoized + full uncached reference)": ["pnpm", "--silent", "button:report"],
  "cli.docs-generate-internal-no-cache": [process.execPath, "packages/docs/scripts/generate.ts", "--audience", "internal", "--no-cache"],
  "cli.contracts-validate": [process.execPath, "packages/validation/src/cli/validate.ts", "packages/specification/contracts", "packages/specification/bindings", "--require-documents"],
}
const cli: Record<string, unknown> = {}
for (const [name, cmd] of Object.entries(commands).filter(([n]) => selected(n))) {
  log(`command ${name}`)
  const runs = Array.from({ length: CLI }, () => timed(cmd))
  cli[name] = { wallMs: summarize(runs.map((r) => r.wallMs)), peakRssBytes: runs.every((r) => r.maxRssBytes !== null) ? summarize(runs.map((r) => r.maxRssBytes!)) : null, exitCodes: [...new Set(runs.map((r) => r.exit))] }
}
results.commands = cli

// Scaling: synthetic components of each dependency shape, and token-set copies.
const scaling: Record<string, unknown>[] = []
if (selected("scaling")) {
  for (const kind of SCALING_KINDS) {
    for (const n of kind === "token-volume" ? VOLUME : SCALE) {
      log(`scaling ${kind} ${n}`)
      const runs = Array.from({ length: SCALE_REPEATS }, () => child(["scale", kind, String(n)]))
      const r = runs[0]
      scaling.push({ kind, count: n, documents: r.documents, components: r.components, tokens: r.tokens, outputBytes: r.outputBytes, validationMs: summarize(runs.map((x) => x.validationMs)), generateInternalMs: summarize(runs.map((x) => x.generateMs)), peakRssBytes: summarize(runs.map((x) => x.maxRssBytes)) })
    }
  }
}
results.scaling = scaling

// Evidence-cache invalidation reach per synthetic dependency graph: the token sets each shape's
// cached code evidence depends on (token-set granularity), out of all token sets.
if (selected("invalidation")) {
  const { tokenSetClosure } = await import("@shadgentic/specification/parity-evidence")
  const { syntheticComponents, SHAPES } = await import("../src/synthetic.ts")
  const { specificationInputs } = await import("../src/inputs.ts")
  const { inputs } = await specificationInputs()
  const doc = (p: string) => JSON.parse(inputs.find((i) => i.path === p)!.content)
  const configuration = doc("contracts/configurations/shadgentic.json")
  results.invalidation = SHAPES.map((shape) => {
    const extra = syntheticComponents(inputs, shape, 1)
    const sets = [...inputs, ...extra].filter((i) => i.path.startsWith("contracts/tokens/")).map((i) => JSON.parse(i.content))
    const component = JSON.parse(extra.find((i) => i.path.startsWith("contracts/components/"))!.content)
    const closure = tokenSetClosure(component, configuration, sets)
    return { shape, tokenSets: sets.length, dependsOn: closure?.length ?? sets.length, granularity: closure ? "token-set-closure" : "all-token-sets", sets: closure ?? "all" }
  })
}

// Storage: generated outputs and caches as they exist after the run.
results.storage = {
  docsGeneratedPublicBytes: size(join(repo, "packages/docs/generated/public")),
  docsGeneratedInternalBytes: size(join(repo, "packages/docs/generated/internal")),
  evidenceCacheBytes: size(join(repo, "node_modules/.cache/shadgentic")),
  turboLocalCacheBytes: size(join(repo, ".turbo/cache")),
}

// CI: wall-clock and total runner time of one GitHub Actions run (requires gh).
const ciRun = opt("--ci-run", "")
if (ciRun) {
  const run = JSON.parse(execFileSync("gh", ["run", "view", ciRun, "--json", "createdAt,updatedAt,conclusion,headSha,jobs"], { cwd: repo, encoding: "utf8" }))
  const secs = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 1000
  results.ci = {
    run: ciRun,
    headSha: run.headSha,
    conclusion: run.conclusion,
    wallSeconds: secs(run.createdAt, run.updatedAt),
    runnerSeconds: run.jobs.reduce((n: number, j: { startedAt: string; completedAt: string }) => n + secs(j.startedAt, j.completedAt), 0),
    jobs: run.jobs.map((j: { name: string; startedAt: string; completedAt: string; steps: { name: string; conclusion: string; startedAt: string; completedAt: string }[] }) => ({
      name: j.name,
      seconds: secs(j.startedAt, j.completedAt),
      steps: j.steps.filter((s) => s.conclusion !== "skipped").map((s) => ({ name: s.name, seconds: secs(s.startedAt, s.completedAt) })),
    })),
  }
}
results.finishedAt = new Date().toISOString()

const json = JSON.stringify(results, null, 2) + "\n"
const record = opt("--record", "")
const out = record ? join(repo, "docs/benchmarks", `${record}.json`) : opt("--out", join(bench, "results", `${(results.startedAt as string).replaceAll(":", "-")}.json`))
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, json)
if (record) {
  const { renderMarkdown } = await import("../src/report.ts")
  writeFileSync(out.replace(/\.json$/, ".md"), renderMarkdown(results as never, record))
}
log(`wrote ${out}`)
