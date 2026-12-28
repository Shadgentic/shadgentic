// shadgentic-sync: token change proposals from the command line (M2).
//   detect  --snapshot <file> [--out <file>]                 Figma snapshot → proposal (file identity checked)
//   propose --token <id> [--select <axis>=<value>] (--value <css> [--detach] | --alias <token id>) [--author <name>] [--out <file>] [--submit]
//           --alias: the slot follows another token; --detach: a slot that follows a token gets its own value
//           --submit sends it to the local Studio (http://127.0.0.1:4317) with the local pairing token
//   propose --revert <proposal.json | Studio proposal id prefix> [--author <name>] [--submit]   undo a committed proposal
//   review  <proposal.json>                                   validation, resolved values, impact
//   apply   <proposal.json> [--css <file>]                    writes the token sets and governed CSS
// Every command reads the specification at packages/specification and refuses stale proposals.

import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { applyProposal, connectedTokens, detectFigmaChanges, fileIdentity, parseProposal, proposeFromCode, readSpecification, revertProposal, reviewProposal, tokenSetsOf, writeGovernedCss, type Proposal } from "../src/index.ts"

const repo = fileURLToPath(new URL("../../..", import.meta.url))
const root = join(repo, "packages/specification")
const [command, ...args] = process.argv.slice(2)
const opt = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const fail = (lines: string[], code = 1) => {
  for (const l of lines) process.stderr.write(`${l}\n`)
  process.exit(code)
}
const commit = () => execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim()
const emit = (p: Proposal) => {
  const text = `${JSON.stringify(p, null, 2)}\n`
  const out = opt("--out")
  if (out) writeFileSync(out, text)
  else process.stdout.write(text)
  process.stderr.write(`proposal ${p.id.slice(7, 19)}: ${p.changes.length} change(s), ${p.surfaced.length} surfaced\n`)
}
const load = (file: string | undefined) => {
  if (!file) fail(["a proposal file is required"], 2)
  const raw = readFileSync(file!, "utf8")
  const parsed = parseProposal(JSON.parse(raw), raw)
  if (!parsed.ok) fail(parsed.errors)
  return (parsed as { proposal: Proposal }).proposal
}

const studioData = () => process.env.SHADGENTIC_STUDIO_DATA ?? join(repo, ".shadgentic/studio")
/** A proposal file, or the Studio record whose id starts with the given hex prefix. */
const priorProposal = (ref: string): Proposal => {
  const file = existsSync(ref) ? ref : readdirSync(join(studioData(), "proposals")).filter((n) => n.startsWith(ref.replace(/^sha256:/, ""))).map((n) => join(studioData(), "proposals", n))
  const files = Array.isArray(file) ? file : [file]
  if (files.length !== 1) fail([`"${ref}" matches ${files.length} proposals`], 2)
  const json = JSON.parse(readFileSync(files[0]!, "utf8"))
  const parsed = parseProposal(json.proposal ?? json)
  if (!parsed.ok) fail(parsed.errors)
  return (parsed as { proposal: Proposal }).proposal
}

const spec = readSpecification(root)
if (command === "detect") {
  const file = opt("--snapshot")
  if (!file) fail(["--snapshot is required"], 2)
  const snapshot = JSON.parse(readFileSync(file!, "utf8"))
  const identity = fileIdentity(snapshot, spec.figmaBinding)
  if (!identity.ok) fail([`refusing: ${identity.reason}`])
  emit(detectFigmaChanges({ snapshot, baseline: spec.baselineSnapshot, binding: spec.figmaBinding, connected: connectedTokens(spec.documents), tokenSets: tokenSetsOf(spec.documents), commit: commit(), file: "canonical" }))
} else if (command === "propose") {
  const token = opt("--token")
  const value = opt("--value")
  const select = opt("--select")
  const revert = opt("--revert")
  const alias = opt("--alias")
  if (!revert && (!token || (!value && !alias))) fail(["--token and --value or --alias (or --revert) are required"], 2)
  const [axis, axisValue] = select ? select.split("=") : []
  const r = revert
    ? revertProposal({ proposal: priorProposal(revert), tokenSets: tokenSetsOf(spec.documents), commit: commit(), author: opt("--author") ?? `revert of ${revert.slice(0, 12)}` })
    : proposeFromCode({ tokenSets: tokenSetsOf(spec.documents), requests: [{ token: token!, ...(value ? { value } : {}), ...(alias ? { alias } : {}), ...(process.argv.includes("--detach") ? { detach: true } : {}), ...(select ? { select: { [axis!]: axisValue! } } : {}) }], commit: commit(), author: opt("--author") ?? "cli", connected: connectedTokens(spec.documents) })
  if (!r.ok) fail(r.errors)
  const proposal = (r as { proposal: Proposal }).proposal
  emit(proposal)
  if (args.includes("--submit")) {
    const token = readFileSync(join(studioData(), "pairing-token"), "utf8").trim()
    const res = await fetch("http://127.0.0.1:4317/api/proposals", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(proposal) })
    const body = (await res.json()) as { ok?: boolean; id?: string; errors?: string[] }
    if (!res.ok || !body.ok) fail([`Studio refused the proposal: ${(body.errors ?? [String(res.status)]).join("; ")}`])
    process.stderr.write(`submitted to Studio: http://127.0.0.1:4317/proposals/${body.id!.slice(7)}\n`)
  }
} else if (command === "review") {
  const r = reviewProposal(spec.documents, load(args[0]))
  const { applied: _applied, ...summary } = r
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
  process.exit(r.ok ? 0 : 1)
} else if (command === "apply") {
  const proposal = load(args[0])
  const r = reviewProposal(spec.documents, proposal)
  if (!r.ok) fail([...r.stale, ...r.conflicts, ...r.validation].map((l) => `refusing: ${l}`))
  const applied = applyProposal(tokenSetsOf(spec.documents), proposal)
  if (!applied.ok) fail(["refusing: the proposal no longer applies"])
  const cssPath = opt("--css") ?? join(repo, "apps/website/src/app/globals.css")
  const css = writeGovernedCss(readFileSync(cssPath, "utf8"), spec.codeBinding, spec.documents, r.applied!)
  for (const f of (applied as { files: { path: string; content: string }[] }).files) writeFileSync(join(root, f.path), f.content)
  writeFileSync(cssPath, css.css)
  process.stdout.write(`applied ${proposal.changes.length} change(s) to ${(applied as { files: unknown[] }).files.length} token set(s); ${css.edits.length} CSS declaration(s) rewritten\n`)
  for (const e of css.edits) process.stdout.write(`  ${e.selector} ${e.name}: ${e.before} → ${e.after}\n`)
  for (const s of css.surfaced) process.stdout.write(`  surfaced: ${s}\n`)
} else fail(["usage: shadgentic-sync detect|propose|review|apply …"], 2)
