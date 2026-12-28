// Turborepo cache-boundary regression check (ADR S5-40). In a temporary git worktree of HEAD,
// mutates one input at a time and verifies through task hashes that every dependent task is
// invalidated and independent tasks are not. Canonical files are never modified.
//   node tools/turbo/check-cache-boundaries.mts [--config <turbo.json>]
// --config checks another configuration in the worktree (for example the pre-fix one).

import { execFileSync } from "node:child_process"
import { appendFileSync, copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const repo = fileURLToPath(new URL("../..", import.meta.url))
const turbo = join(repo, "node_modules/.bin/turbo")
const ALL_PACKAGES = ["contracts", "tokens", "upstream", "validation", "specification", "docs", "explorer", "bench", "website", "sync", "studio", "figma-plugin", "cli"] as const
type Pkg = (typeof ALL_PACKAGES)[number]
// Studio and the plugin aren't in the public mirror (tools/mirror): only the packages present are watched.
const PRIVATE_APPS: Partial<Record<Pkg, string>> = { studio: "apps/studio", "figma-plugin": "apps/figma-plugin" }
const PACKAGES: Pkg[] = ALL_PACKAGES.filter((p) => !PRIVATE_APPS[p] || existsSync(join(repo, PRIVATE_APPS[p]!)))

// Packages whose files (directly or through a declared external input) each package's tasks read.
const ALL = [...PACKAGES]
// Everything reading the contracts package: all of them (the Figma plugin through the tokens package,
// whose snapshot hash it bundles so the plugin and Studio hash a file's variables the same way).
const CONTRACTS: Pkg[] = [...PACKAGES]
const SPEC: Pkg[] = ["specification", "docs", "explorer", "bench", "website", "sync", "studio", "cli"]
const MUTATIONS: { name: string; file?: string; env?: Record<string, string>; changed: Pkg[]; build?: boolean }[] = [
  { name: "canonical contract", file: "packages/specification/contracts/components/button.json", changed: SPEC },
  { name: "token set", file: "packages/specification/contracts/tokens/radius.json", changed: SPEC },
  { name: "configuration", file: "packages/specification/contracts/configurations/shadgentic.json", changed: SPEC },
  { name: "platform binding", file: "packages/specification/bindings/code/website.json", changed: SPEC },
  { name: "Figma evidence", file: "packages/specification/evidence/figma/components/button.snapshot.json", changed: SPEC },
  { name: "upstream lock", file: "packages/specification/upstream.lock.json", changed: SPEC },
  { name: "parity engine", file: "packages/specification/src/button-parity.ts", changed: SPEC },
  { name: "upstream implementation", file: "apps/website/src/components/ui/button.tsx", changed: SPEC },
  { name: "implementation stylesheet", file: "apps/website/src/app/globals.css", changed: SPEC },
  { name: "schema", file: "packages/contracts/schemas/component.schema.json", changed: CONTRACTS },
  { name: "transformation vocabulary", file: "packages/contracts/vocabularies/transforms.json", changed: CONTRACTS },
  { name: "style property vocabulary", file: "packages/contracts/vocabularies/style-properties.json", changed: CONTRACTS },
  { name: "token engine", file: "packages/tokens/src/evaluate.ts", changed: ["tokens", "validation", "specification", "docs", "explorer", "bench", "website", "sync", "studio", "figma-plugin", "cli"] },
  { name: "validation engine", file: "packages/validation/src/pipeline.ts", changed: ["validation", "specification", "docs", "explorer", "bench", "website", "sync", "studio", "cli"] },
  { name: "validation fixtures", file: "packages/validation/test/fixtures/bases/bindings/button.json", changed: ["validation", "specification", "docs", "explorer", "bench", "website", "sync", "studio", "cli"] },
  { name: "upstream engine", file: "packages/upstream/src/lock.ts", changed: ["upstream", "specification", "docs", "explorer", "bench", "website", "sync", "studio", "cli"] },
  { name: "documentation generator", file: "packages/docs/src/generate.ts", changed: ["docs", "explorer", "bench", "website"] },
  { name: "release blockers", file: "tools/tracking/outstanding.json", changed: ["docs", "explorer", "bench", "website"] },
  { name: "lockfile", file: "pnpm-lock.yaml", changed: ALL },
  { name: "website dependency manifest", file: "apps/website/package.json", changed: SPEC },
  { name: "pattern composition evidence", file: "packages/specification/evidence/figma/patterns/datatable.snapshot.json", changed: SPEC },
  { name: "text-style evidence", file: "packages/specification/evidence/figma/text-styles.snapshot.json", changed: SPEC },
  { name: "Figma variable snapshot", file: "packages/specification/evidence/figma/variables.snapshot.json", changed: [...SPEC, "figma-plugin"] },
  { name: "agreed Figma values", file: "packages/specification/evidence/figma/agreed-values.json", changed: SPEC },
  { name: "proposal engine", file: "packages/sync/src/figma.ts", changed: ["sync", "studio", "cli"] },
  { name: "Studio source", file: "apps/studio/src/lib/studio.ts", changed: ["studio"] },
  { name: "CLI source", file: "packages/cli/src/init.ts", changed: ["cli", "studio"] },
  { name: "plugin source", file: "apps/figma-plugin/src/core.ts", changed: ["figma-plugin"] },
  { name: "pattern example", file: "apps/website/src/examples/patterns/data-table/basic.tsx", changed: ["website"] },
  { name: "website page only", file: "apps/website/src/app/page.tsx", changed: ["website"] },
  { name: "unrelated documentation", file: "README.md", changed: [] },
  { name: "documentation audience", env: { SHADGENTIC_DOCS_AUDIENCE: "internal" }, changed: [], build: true },
]

// A mutation of a file that isn't here (a private app's source) is left out; expected packages that aren't here are too.
for (let i = MUTATIONS.length - 1; i >= 0; i--) {
  const m = MUTATIONS[i]!
  if (m.file && !existsSync(join(repo, m.file))) MUTATIONS.splice(i, 1)
  else m.changed = m.changed.filter((p) => PACKAGES.includes(p))
}

const tasksOf = (p: Pkg) => [`@shadgentic/${p}#test`, `@shadgentic/${p}#typecheck`, ...(p === "website" ? ["@shadgentic/website#build"] : []), ...(p === "docs" ? ["@shadgentic/docs#generate"] : [])]
const watched = PACKAGES.flatMap(tasksOf)

const dir = mkdtempSync(join(tmpdir(), "sg-turbo-"))
execFileSync("git", ["worktree", "add", "--detach", dir, "HEAD"], { cwd: repo, stdio: "ignore" })
const config = process.argv.includes("--config") ? process.argv[process.argv.indexOf("--config") + 1]! : undefined
if (config) {
  copyFileSync(config, join(dir, "turbo.json"))
  execFileSync("git", ["commit", "-qam", "config under test", "--no-verify"], { cwd: dir, env: { ...process.env, GIT_AUTHOR_NAME: "check", GIT_AUTHOR_EMAIL: "check@localhost", GIT_COMMITTER_NAME: "check", GIT_COMMITTER_EMAIL: "check@localhost" } })
}
const hashes = (env: Record<string, string> = {}) => {
  const out = execFileSync(turbo, ["run", "test", "typecheck", "build", "generate", "--dry=json"], { cwd: dir, encoding: "utf8", env: { ...process.env, ...env }, maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] })
  return new Map((JSON.parse(out).tasks as { taskId: string; hash: string }[]).map((t) => [t.taskId, t.hash]))
}

const failures: string[] = []
try {
  const base = hashes()
  for (const id of watched) if (!base.has(id)) failures.push(`baseline: task ${id} is missing`)
  for (const m of MUTATIONS) {
    if (m.file) appendFileSync(join(dir, m.file), "\n")
    const after = hashes(m.env)
    execFileSync("git", ["checkout", "--", "."], { cwd: dir })
    const expected = new Set([...m.changed.flatMap(tasksOf), ...(m.build ? ["@shadgentic/website#build"] : [])])
    const changed = watched.filter((id) => after.get(id) !== base.get(id))
    const stale = [...expected].filter((id) => !changed.includes(id))
    const extra = changed.filter((id) => !expected.has(id))
    if (stale.length) failures.push(`${m.name}: not invalidated (stale): ${stale.join(", ")}`)
    if (extra.length) failures.push(`${m.name}: unexpectedly invalidated: ${extra.join(", ")}`)
    process.stdout.write(`${stale.length || extra.length ? "FAIL" : "ok  "} ${m.name}: ${changed.length} of ${watched.length} watched tasks invalidated\n`)
  }
} finally {
  execFileSync("git", ["worktree", "remove", "--force", dir], { cwd: repo, stdio: "ignore" })
  rmSync(dir, { recursive: true, force: true })
}
for (const f of failures) process.stderr.write(`${f}\n`)
process.stdout.write(failures.length ? `${failures.length} cache-boundary failure(s)\n` : `Cache boundaries OK: ${MUTATIONS.length} mutations, ${watched.length} watched tasks\n`)
process.exit(failures.length ? 1 : 0)
