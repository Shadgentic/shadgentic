// Publication dry-run: builds a release candidate from the public generation and verifies it.
//   node scripts/release.ts --version <semver>   -> generated/release/<version>/
// Never publishes, deploys or pushes anything. Exit 1 when any publication requirement fails;
// with the real specification this is expected until authorization and licensing are resolved.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { loadLock, verifyLock } from "@shadgentic/upstream"
import { buildRelease, generateDocs, releaseTargets, verifyRelease, type BlockerInput, type LockInput } from "../src/index.ts"
import { root, specificationInputs } from "./inputs.ts"

const args = process.argv.slice(2)
const version = args.includes("--version") ? (args[args.indexOf("--version") + 1] ?? "") : ""
const repo = join(root, "../..")
const fail = (errors: string[]) => {
  for (const e of errors) process.stderr.write(`${e}\n`)
  process.stdout.write(`REJECTED release ${version || "(no version)"}: ${errors.length} unmet publication requirement(s).\n`)
  process.exit(1)
}

// Upstream references come from the lock, verified offline against the local files first.
const { lock, findings } = loadLock(repo, "packages/specification/upstream.lock.json")
if (!lock) fail(findings.map((f) => `${f.code} ${f.path}: ${f.message}`))
const lockFindings = verifyLock(repo, lock!, {
  lockedDirectories: ["apps/website/src/components/ui", "apps/website/src/components/ai-elements"],
  pnpmLock: readFileSync(join(repo, "pnpm-lock.yaml"), "utf8"),
})
if (lockFindings.length) fail(lockFindings.map((f) => `${f.code} ${f.path}: ${f.message}`))

const { inputs, parity } = await specificationInputs("public")
const blockers = (JSON.parse(readFileSync(join(repo, "tools/tracking/outstanding.json"), "utf8")) as { items: BlockerInput[] }).items
const result = buildRelease({ generated: generateDocs(inputs, { audience: "public", parity }), version, lock: lock as unknown as LockInput, blockers })
if (!result.ok) fail(result.errors)
const candidate = result as Extract<typeof result, { ok: true }>

// Immutable: an existing candidate for this version must be byte-identical.
const out = join(root, "generated/release", version)
const readTree = (dir: string, files: Record<string, string> = {}): Record<string, string> => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) readTree(p, files)
    else files[relative(out, p).split("\\").join("/")] = readFileSync(p, "utf8")
  }
  return files
}
if (existsSync(out)) {
  if (JSON.stringify(readTree(out)) !== JSON.stringify(Object.fromEntries(Object.entries(candidate.files).sort()))) fail([`Release ${version} already exists with different content; release candidates are immutable.`])
} else {
  for (const [p, t] of Object.entries(candidate.files)) {
    mkdirSync(dirname(join(out, p)), { recursive: true })
    writeFileSync(join(out, p), t)
  }
}
const errors = verifyRelease(readTree(out))
for (const [target, files] of Object.entries(releaseTargets(readTree(out), version))) {
  const prefix = target === "website" ? `releases/${version}/` : `${version}/`
  errors.push(...verifyRelease(Object.fromEntries(Object.entries(files).map(([p, t]) => [p.slice(prefix.length), t]))).map((e) => `${target}: ${e}`))
}
if (errors.length) fail(errors)
process.stdout.write(`OK release candidate ${version}: ${candidate.manifest.files.length + 1} files; ${candidate.candidateDigest}\n`)
