// Records approved visual-only modifications of locked upstream files (components reading their tokens):
// for each file, rebuilds the installed upstream content (main's locked file, with any recorded patch
// reversed, checked against the lock's install hash), writes the patch from it to the local file, and
// updates the lock entry (local hash, visual-only, patch, summary, approval). Never records anything
// the maintainer has not approved: the approval URL is required.
//
//   node scripts/record-visual.ts --approval <pull request URL> --summary <text> <local path>…
//   … --functional   records an approved functional fix instead (functional-extension), keeping the
//                    API check: a fix that changes the API is not recorded here

import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { apiDigest, extractApi } from "../src/extract-api.ts"

const root = fileURLToPath(new URL("../../..", import.meta.url))
const LOCK = join(root, "packages/specification/upstream.lock.json")
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex")
const opt = (k: string) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined)
const approval = opt("--approval")
const summary = opt("--summary")
const functional = process.argv.includes("--functional")
const files = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !["--approval", "--summary"].includes(all[i - 1]!))
if (!approval || !/^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+$/.test(approval) || !summary || !files.length) {
  throw new Error("usage: record-visual.ts --approval <pull request URL> --summary <text> <local path>…")
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const lock = JSON.parse(readFileSync(LOCK, "utf8")) as any
const today = new Date().toISOString().slice(0, 10)
for (const path of files) {
  const entry = lock.upstreams.flatMap((u: { files: unknown[] }) => u.files).find((f: { local: { path: string } }) => f.local.path === path)
  if (!entry) throw new Error(`${path}: not in the lock`)
  const work = mkdtempSync(join(tmpdir(), "record-visual-"))
  const upstream = join(work, basename(path))
  // The locked file: the committed version whose hash the lock records (HEAD, main, or an earlier commit of a stacked branch).
  const history = execFileSync("git", ["log", "--format=%H", "-n", "20", "HEAD", "--", path], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean)
  const locked = ["HEAD", "origin/main", "main", ...history].map((rev) => {
    try {
      return execFileSync("git", ["show", `${rev}:${path}`], { cwd: root, stdio: ["ignore", "pipe", "ignore"] })
    } catch {
      return undefined
    }
  }).find((b) => b && sha(b) === entry.local.sha256)
  if (!locked) throw new Error(`${path}: no committed version matches the lock's local hash`)
  writeFileSync(upstream, locked)
  if (entry.modification.patch) execFileSync("patch", ["-s", "-R", upstream, join(root, entry.modification.patch.path)], { cwd: work })
  if (sha(readFileSync(upstream)) !== entry.install.expectedSha256) throw new Error(`${path}: the rebuilt upstream content doesn't match the lock's install hash`)
  const local = readFileSync(join(root, path))
  if (sha(local) === entry.install.expectedSha256) throw new Error(`${path}: identical to upstream; nothing to record`)
  let diff = ""
  try {
    execFileSync("diff", ["-u", upstream, join(root, path)])
  } catch (e) {
    diff = String((e as { stdout: Buffer }).stdout)
  }
  const patch = diff.replace(/^--- .*\n\+\+\+ .*\n/, `--- a/${path}\n+++ b/${path}\n`)
  const patchPath = `packages/specification/upstream-patches/shadcn/${basename(path).replace(/\.tsx?$/, "")}.patch`
  mkdirSync(dirname(join(root, patchPath)), { recursive: true })
  writeFileSync(join(root, patchPath), patch)
  // A visual-only change keeps the API: only the hashes of exported class strings (cva base classes)
  // may differ; any other API difference is not visual-only and stops here.
  const withoutClasses = (text: string) => JSON.stringify(extractApi(path, text), (k, v) => (k === "baseClassSha256" ? undefined : v))
  if (withoutClasses(readFileSync(upstream, "utf8")) !== withoutClasses(local.toString("utf8"))) throw new Error(`${path}: its API changed beyond class strings; not a visual-only modification`)
  entry.api.digest = apiDigest(extractApi(path, local.toString("utf8")))
  entry.local.sha256 = sha(local)
  entry.modification = { status: functional ? "functional-extension" : "visual-only", patch: { path: patchPath, sha256: sha(patch) }, summary, approval: { by: "github:matmac", at: today, evidence: { kind: "pull-request-review", url: approval } } }
  process.stdout.write(`${path}: recorded (${patchPath})\n`)
}
writeFileSync(LOCK, `${JSON.stringify(lock, null, 2)}\n`)
