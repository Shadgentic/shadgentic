// Counts validation and parity invocations of real commands (ADR S5-34). Measurement only.
//   node scripts/invocations.ts [<repository root>]   (defaults to this repository)

import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const repo = process.argv[2] ?? fileURLToPath(new URL("../../..", import.meta.url))
const hooks = fileURLToPath(new URL("./count-hooks.mjs", import.meta.url))
const commands: Record<string, string[]> = {
  "docs generate (public)": ["node", "packages/docs/scripts/generate.ts"],
  "docs check (public)": ["node", "packages/docs/scripts/generate.ts", "--check"],
  "docs generate (internal)": ["node", "packages/docs/scripts/generate.ts", "--audience", "internal"],
  "release dry-run": ["node", "packages/docs/scripts/release.ts", "--version", "0.0.0-count"],
  "website build": ["pnpm", "--filter", "@shadgentic/website", "build"],
}
const results: Record<string, unknown> = {}
for (const [name, cmd] of Object.entries(commands)) {
  const dir = mkdtempSync(join(tmpdir(), "sg-count-"))
  const file = join(dir, "counts.jsonl")
  const r = spawnSync(cmd[0]!, cmd.slice(1), { cwd: repo, encoding: "utf8", env: { ...process.env, CI: "", VERCEL: "", NODE_OPTIONS: `--import ${hooks}`, SG_COUNT_FILE: file }, maxBuffer: 1 << 26 })
  const lines = (() => {
    try {
      return readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l) as { counts: Record<string, number> })
    } catch {
      return []
    }
  })()
  rmSync(dir, { recursive: true, force: true })
  const total: Record<string, number> = {}
  for (const l of lines) for (const [k, v] of Object.entries(l.counts)) total[k] = (total[k] ?? 0) + v
  results[name] = { exit: r.status, processes: lines.length, ...total }
}
process.stdout.write(JSON.stringify(results, null, 2) + "\n")
