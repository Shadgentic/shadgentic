// Packs the packages a company repository installs (M6) and uses them from outside the workspace,
// as a consumer would after installing from the private registry, including `shadgentic init` and
// `shadgentic check`. Fails when a published package
// cannot load, depends on a workspace-only package, or cannot review a change of the reference
// specification. Run after `pnpm build`. Nothing is published.

import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const repo = fileURLToPath(new URL("../..", import.meta.url))
const PUBLISHED = ["contracts", "tokens", "validation", "sync", "cli"]
const dir = mkdtempSync(join(tmpdir(), "sg-consumer-"))
const failures: string[] = []
try {
  const modules = join(dir, "node_modules")
  for (const p of PUBLISHED) {
    const out = execFileSync("pnpm", ["pack", "--pack-destination", dir], { cwd: join(repo, "packages", p), encoding: "utf8" }).trim().split("\n").at(-1)!
    const target = join(modules, "@shadgentic", p)
    mkdirSync(target, { recursive: true })
    execFileSync("tar", ["-xzf", out, "-C", target, "--strip-components=1"])
    const manifest = JSON.parse(readFileSync(join(target, "package.json"), "utf8")) as { dependencies?: Record<string, string> }
    for (const d of Object.keys(manifest.dependencies ?? {})) {
      if (d.startsWith("@shadgentic/") && !PUBLISHED.includes(d.slice("@shadgentic/".length))) failures.push(`@shadgentic/${p} depends on unpublished ${d}`)
    }
  }
  // Third-party dependencies come from the workspace install (no download).
  const ajv = dirname(createRequire(join(repo, "packages/validation/package.json")).resolve("ajv/package.json"))
  symlinkSync(ajv, join(modules, "ajv"))
  writeFileSync(
    join(dir, "use.mjs"),
    `import { proposeFromCode, readSpecification, reviewProposal, tokenSetsOf } from "@shadgentic/sync"
const spec = readSpecification(process.argv[2])
const r = proposeFromCode({ tokenSets: tokenSetsOf(spec.documents), requests: [{ token: "sg.token.base.color.neutral.300", value: "oklch(0.6 0.1 30)" }], commit: "0".repeat(40), author: "consumer" })
if (!r.ok) throw new Error(r.errors.join("; "))
const v = reviewProposal(spec.documents, r.proposal)
if (!v.ok || v.changes.length !== 1) throw new Error("review failed: " + v.validation.slice(0, 3).join("; "))
`,
  )
  try {
    execFileSync("node", ["use.mjs", join(repo, "packages/specification")], { cwd: dir, stdio: ["ignore", "ignore", "pipe"] })
  } catch (e) {
    failures.push(`consumer use failed: ${String((e as { stderr?: Buffer }).stderr ?? e).split("\n").slice(0, 3).join(" ")}`)
  }
  // The command a company runs: create a repository (the design system alone: no Next.js app, offline), then check it.
  try {
    const cli = join(modules, "@shadgentic/cli/dist/cli.js")
    execFileSync("node", [cli, "init", "acme", "--no-app"], { cwd: dir, stdio: ["ignore", "ignore", "pipe"] })
    execFileSync("node", [cli, "check", "acme"], { cwd: dir, stdio: ["ignore", "ignore", "pipe"] })
  } catch (e) {
    failures.push(`shadgentic init/check failed: ${String((e as { stderr?: Buffer }).stderr ?? e).split("\n").slice(0, 3).join(" ")}`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
for (const f of failures) process.stderr.write(`${f}\n`)
process.stdout.write(failures.length ? `${failures.length} consumer failure(s)\n` : `Consumer check OK: ${PUBLISHED.length} packages packed, installed and used outside the workspace\n`)
process.exit(failures.length ? 1 : 0)
