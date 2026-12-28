// Updates the shadcn/ui pin (docs/specs/upstream-verification.md §6): moves the locked components to
// a newer upstream revision without losing Shadgentic's changes.
//
//   1. Install every locked component with the shadcn CLI into a scratch project of the same style
//      (`npx shadcn@<cli> add <names> --yes --overwrite`): these are the files a user gets today.
//   2. node scripts/update.ts --installed <scratch project> --registry <dir of the locked registry URLs' JSON>
//        --sources <upstream checkout, or the locked source paths fetched at the commit> [--resolved <dir>] --commit <sha> --tree <sha> --committed-at <iso> --cli <version>
//
// For each component whose installed file changed, a three-way merge of the pinned upstream file
// (rebuilt from the recorded patch), Shadgentic's file and the new upstream file. Where both changed
// the same lines and upstream only removed or added classes Shadgentic's line still has (or lacks),
// upstream's class change is applied to Shadgentic's line. Anything else is left as a marked conflict
// and the script stops without writing, so every change is resolved by a person. Then the local
// files, patches and lock entries are rewritten. Reproduction is recorded as not-run: re-running the
// build harness at the new revision is a separate task (§3).

import { execFileSync, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { apiDigest, extractApi } from "../src/extract-api.ts"

const args = process.argv.slice(2)
const opt = (name: string) => {
  const v = args.includes(name) ? args[args.indexOf(name) + 1] : undefined
  if (!v) throw new Error(`missing ${name}`)
  return v
}
const repo = fileURLToPath(new URL("../../..", import.meta.url))
const LOCK = join(repo, "packages/specification/upstream.lock.json")
const sha = (text: string | Buffer) => createHash("sha256").update(text).digest("hex")
const read = (path: string) => readFileSync(join(repo, path), "utf8")

type Obj = Record<string, any>
const lock = JSON.parse(read("packages/specification/upstream.lock.json")) as Obj
const shadcn = (lock.upstreams as Obj[]).find((u) => u.id === "shadcn-ui")!

/** The pinned upstream file: the local file with its recorded patch reversed. */
function pinnedOf(f: Obj): string {
  const local = read(f.local.path)
  if (!f.modification?.patch) return local
  const tmp = mkdtempSync(join(tmpdir(), "sg-update-"))
  mkdirSync(dirname(join(tmp, f.local.path)), { recursive: true })
  writeFileSync(join(tmp, f.local.path), local)
  execFileSync("git", ["apply", "-R", join(repo, f.modification.patch.path)], { cwd: tmp })
  const text = readFileSync(join(tmp, f.local.path), "utf8")
  rmSync(tmp, { recursive: true, force: true })
  if (sha(text) !== f.install.expectedSha256) throw new Error(`${f.local.path}: the rebuilt pinned file does not match the lock`)
  return text
}

const classes = (text: string): string[] => text.match(/[^\s"'`]+/g) ?? []
const minus = (a: string[], b: string[]) => {
  const rest = [...b]
  return a.filter((x) => {
    const i = rest.indexOf(x)
    if (i < 0) return true
    rest.splice(i, 1)
    return false
  })
}

/** Upstream's class change applied to Shadgentic's lines, when every class it removed is still there. */
function rebaseClasses(ours: string, base: string, latest: string): string | undefined {
  if (ours.split("\n").length !== base.split("\n").length || base.split("\n").length !== latest.split("\n").length) return undefined
  const lines = ours.split("\n").map((o, i) => {
    const [b, l] = [base.split("\n")[i]!, latest.split("\n")[i]!]
    if (b === l) return o
    const removed = minus(classes(b), classes(l))
    const added = minus(classes(l), classes(b))
    if (removed.some((c) => !classes(o).includes(c))) return undefined
    let out = o
    for (const c of removed) out = out.replace(new RegExp(`(?<=["'\`\\s])${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=["'\`\\s])\\s?`), "")
    // Added classes go before the closing quote of the class string.
    return added.length ? out.replace(/(["'`])(,?)\s*$/, ` ${added.join(" ")}$1$2`).replace(/\s+(["'`],?)\s*$/, (m) => m.trim()) : out
  })
  return lines.some((l) => l === undefined) ? undefined : lines.join("\n")
}

function merge(name: string, ours: string, base: string, latest: string): { content: string; conflicts: number } {
  const tmp = mkdtempSync(join(tmpdir(), "sg-update-"))
  for (const [f, t] of [["ours", ours], ["base", base], ["latest", latest]] as const) writeFileSync(join(tmp, f), t)
  const out = spawnSync("git", ["merge-file", "-p", "--diff3", "-L", "shadgentic", "-L", "pinned", "-L", "latest", "ours", "base", "latest"], { cwd: tmp, encoding: "utf8" })
  rmSync(tmp, { recursive: true, force: true })
  if (out.status === null || out.status < 0 || out.status > 127) throw new Error(`git merge-file failed for ${name}: ${out.stderr}`)
  let conflicts = 0
  const content = out.stdout.replace(/^<<<<<<< shadgentic\n([\s\S]*?)^\|\|\|\|\|\|\| pinned\n([\s\S]*?)^=======\n([\s\S]*?)^>>>>>>> latest\n/gm, (hunk, o: string, b: string, l: string) => {
    const r = rebaseClasses(o, b, l)
    if (r === undefined) conflicts++
    return r ?? hunk
  })
  return { content, conflicts }
}

/** The patch from the upstream file to the local one, in the recorded form (a/ and b/ the repository path). */
function patchOf(path: string, upstream: string, local: string): string {
  const tmp = mkdtempSync(join(tmpdir(), "sg-update-"))
  writeFileSync(join(tmp, "a"), upstream)
  writeFileSync(join(tmp, "b"), local)
  const out = spawnSync("git", ["diff", "--no-index", "--no-prefix", "a", "b"], { cwd: tmp, encoding: "utf8" }).stdout
  rmSync(tmp, { recursive: true, force: true })
  return `--- a/${path}\n+++ b/${path}\n${out.slice(out.indexOf("@@"))}`
}

const installed = opt("--installed")
const registry = opt("--registry")
const sources = opt("--sources")
// Components whose conflicts a person resolved: the merged file, without conflict markers.
const resolved = args.includes("--resolved") ? opt("--resolved") : undefined
const results: { file: string; status: string }[] = []
const writes: [string, string][] = []
for (const f of shadcn.files as Obj[]) {
  const name = basename(f.local.path)
  // The scratch project uses the website's src/ layout.
  const now = readFileSync(join(installed, f.local.path.replace(/^apps\/website\//, "")), "utf8")
  const pinned = pinnedOf(f)
  const local = read(f.local.path)
  let next = local
  if (now !== pinned) {
    const byHand = resolved && existsSync(join(resolved, name)) ? readFileSync(join(resolved, name), "utf8") : undefined
    if (byHand?.includes("<<<<<<<")) throw new Error(`${name}: the resolved file still has conflict markers`)
    const m = byHand !== undefined ? { content: byHand, conflicts: 0 } : f.modification.status === "untouched" ? { content: now, conflicts: 0 } : merge(name, local, pinned, now)
    if (m.conflicts) {
      results.push({ file: name, status: `${m.conflicts} conflict(s)` })
      writeFileSync(join(tmpdir(), `sg-update-${name}`), m.content)
      continue
    }
    next = m.content
    results.push({ file: name, status: "updated" })
  }
  const source = readFileSync(join(sources, f.source.path), "utf8")
  const item = JSON.parse(readFileSync(join(registry, basename(f.registry.url)), "utf8")) as Obj
  const served = (item.files as Obj[]).find((x) => basename(x.path) === name)!.content as string
  f.source.sha256 = sha(source)
  f.registry.contentSha256 = sha(served)
  f.reproduction = { status: "not-run" }
  // The CLI installed this file, so the recorded upstream file is what `shadcn add` gives (identical by construction).
  f.install = { status: "identical", expectedSha256: sha(now) }
  f.local.sha256 = sha(next)
  // An unchanged component keeps its patch byte for byte.
  if (f.modification.patch && now !== pinned) {
    const patch = patchOf(f.local.path, now, next)
    writes.push([f.modification.patch.path, patch])
    f.modification.patch.sha256 = sha(patch)
  }
  const api = extractApi(f.local.path, next)
  f.api = { digest: apiDigest(api), unresolved: api.unresolved.length }
  if (next !== local) writes.push([f.local.path, next])
}
for (const r of results) process.stdout.write(`${r.file}: ${r.status}\n`)
const conflicted = results.filter((r) => r.status.includes("conflict"))
if (conflicted.length) {
  process.stdout.write(`Not written: resolve the conflicts in ${tmpdir()}/sg-update-<file>, save the resolved files in a directory and run again with --resolved <directory>.\n`)
  process.exit(1)
}
shadcn.commit = opt("--commit")
shadcn.tree = opt("--tree")
shadcn.committedAt = opt("--committed-at")
shadcn.registryFetchedAt = new Date().toISOString().replace(/\.\d+Z$/, "Z")
shadcn.configuration.cli = opt("--cli")
shadcn.install = { method: "shadcn-cli-add", cli: opt("--cli"), ranAt: shadcn.registryFetchedAt }
for (const [path, text] of writes) writeFileSync(join(repo, path), text)
writeFileSync(LOCK, `${JSON.stringify(lock, null, 2)}\n`)
process.stdout.write(`Lock updated to ${shadcn.commit}: ${results.length} component(s) changed upstream; reproduction recorded as not-run.\n`)
