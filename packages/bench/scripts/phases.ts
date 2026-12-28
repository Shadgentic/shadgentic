// Phase breakdown of internal documentation generation (OI-018): the steps of
// packages/docs/scripts/generate.ts, timed one by one, writing to a temporary directory instead of
// packages/docs/generated. Measurement only.
//   node scripts/phases.ts [--audience internal|public] [--no-cache] [--cache-dir <dir>]
// `--cache-dir` points the evidence cache at another directory (an empty one gives a cold cache);
// without it the default cache directory is used.

const t0 = performance.now()
const { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } = await import("node:fs")
const { tmpdir } = await import("node:os")
const { dirname, join, relative } = await import("node:path")
const { fileURLToPath } = await import("node:url")
const docs = await import("@shadgentic/docs")
const { parityProvider, parityPairs } = await (async () => {
  const s = await import("@shadgentic/specification/parity-evidence")
  const d = await import("@shadgentic/docs")
  return { parityProvider: s.parityProvider, parityPairs: (d as any).parityPairs }
})()
const importMs = performance.now() - t0

const args = process.argv.slice(2)
const opt = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const audience = (opt("--audience") ?? "internal") as "internal" | "public"
const repo = fileURLToPath(new URL("../../..", import.meta.url))
const spec = join(repo, "packages/specification")
const cacheDir = opt("--cache-dir") ?? join(repo, "node_modules/.cache/shadgentic/evidence")
const phases: Record<string, number> = { startupAndImportMs: Math.round(t0), importMs }
const time = async <T>(name: string, f: () => T | Promise<T>) => {
  const t = performance.now()
  const r = await f()
  phases[name] = performance.now() - t
  return r
}

const inputs = await time("readInputsMs", () => {
  const read = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? read(p) : n.endsWith(".json") ? [p] : []
  })
  return ["contracts", "bindings"].flatMap((d) => read(join(spec, d))).sort().map((p) => ({ path: relative(spec, p).split("\\").join("/"), content: readFileSync(p, "utf8") }))
})
const parity = parityProvider(spec, { cache: args.includes("--no-cache") ? false : { dir: cacheDir } })
const pairs = await time("selectPairsMs", () => parityPairs(inputs, { audience, supports: parity.supports }))
await time("parityPrepareMs", () => parity.prepare(pairs))
const result = await time("generateDocsMs", () => docs.generateDocs(inputs, { audience, parity }))
if (!result.ok) throw new Error(result.errors.join("\n"))
const out = mkdtempSync(join(tmpdir(), "sg-bench-phases-"))
await time("writeMs", () => {
  for (const [name, text] of Object.entries(result.files)) {
    mkdirSync(dirname(join(out, name)), { recursive: true })
    writeFileSync(join(out, name), text as string)
  }
})
const written = await time("readBackMs", () => {
  const files: Record<string, string> = {}
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n)
      if (statSync(p).isDirectory()) walk(p)
      else files[relative(out, p).split("\\").join("/")] = readFileSync(p, "utf8")
    }
  }
  walk(out)
  return files
})
const errors = await time("verifyMs", () => docs.verifyOutput(written, result, audience))
await time("finalLeakScanMs", () => Object.entries(written).flatMap(([n, t]) => docs.scanOutput(n, t, result.sensitive)))
rmSync(out, { recursive: true, force: true })
if (errors.length) throw new Error(errors.join("\n"))
phases.totalInProcessMs = performance.now() - t0
phases.maxRssMiB = process.resourceUsage().maxRSS / 1024
phases.outputBytes = Object.values(result.files).reduce((n: number, t) => n + Buffer.byteLength(t as string), 0)
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(phases).map(([k, v]) => [k, Math.round(v * 10) / 10]))) + "\n")
