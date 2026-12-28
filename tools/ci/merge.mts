// Autonomous squash-merge with procedural safeguards (acceleration plan, M1). The repository is
// private on a plan without branch protection, so nothing on GitHub enforces these checks: this
// script is the gate, and it never bypasses a failed, missing or pending check.
//   node tools/ci/merge.mts <pr-number> [--dry-run]
//
// Merges only when: the PR is open, not a draft, unlabelled `needs-founder`, based on main and
// mergeable; its head contains the current main tip (so the checked tree is the merged tree); every
// check run on the exact head commit completed without failure and Quality Checks succeeded (a
// `milestone` PR must also have run the full level); and neither head nor main moved meanwhile.
// The merge pins the head with --match-head-commit.

import { execFileSync } from "node:child_process"

export interface PullRequest {
  number: number
  state: string
  isDraft: boolean
  baseRefName: string
  headRefOid: string
  mergeable: string
  labels: { name: string }[]
}
export interface CheckRun {
  name: string
  status: string
  conclusion: string | null
  started_at: string | null
  /** The workflow run (check suite) the check belongs to; re-runs of jobs stay in their suite. */
  check_suite?: { id: number }
}

const GATE = "Quality Checks"

const PASSING = new Set(["success", "skipped", "neutral"])

/** The latest check run per name: a re-run supersedes the attempt before it. */
export function latestRuns(runs: readonly CheckRun[]): CheckRun[] {
  // A CI workflow run superseded by a newer CI run on the same head (for example one cancelled when a
  // label started a full run) no longer counts. Both must be CI runs (they carry the gate job); any
  // other suite is kept, so nothing outside CI is ever dropped.
  const gateSuites = runs.filter((r) => r.name === GATE && r.check_suite).map((r) => r.check_suite!.id)
  const newest = gateSuites.length ? Math.max(...gateSuites) : undefined
  const counted = runs.filter((r) => !(r.check_suite && newest !== undefined && r.check_suite.id !== newest && gateSuites.includes(r.check_suite.id)))
  const latest = new Map<string, CheckRun>()
  for (const r of counted) {
    const prev = latest.get(r.name)
    if (!prev || (r.started_at ?? "") > (prev.started_at ?? "")) latest.set(r.name, r)
  }
  return [...latest.values()]
}

export function mergeBlockers(pr: PullRequest, runs: readonly CheckRun[], head: { containsMain: boolean }): string[] {
  const blockers: string[] = []
  const labels = pr.labels.map((l) => l.name)
  if (pr.state !== "OPEN") blockers.push(`state is ${pr.state}`)
  if (pr.isDraft) blockers.push("draft")
  if (labels.includes("needs-founder")) blockers.push("labelled needs-founder")
  if (pr.baseRefName !== "main") blockers.push(`base is ${pr.baseRefName}, not main`)
  if (pr.mergeable !== "MERGEABLE") blockers.push(`mergeable is ${pr.mergeable}`)
  if (!head.containsMain) blockers.push("head does not contain the current main tip (update the branch, then wait for CI)")
  const latest = latestRuns(runs)
  if (!latest.length) blockers.push("no check runs on the head commit")
  for (const r of latest) {
    if (r.status !== "completed") blockers.push(`${r.name}: ${r.status}`)
    else if (!PASSING.has(r.conclusion ?? "")) blockers.push(`${r.name}: ${r.conclusion}`)
  }
  const quality = latest.find((r) => r.name === "Quality Checks")
  // Quality Checks must be a success, not merely passing (a skipped gate is no gate).
  if (!quality) blockers.push("Quality Checks: missing")
  else if (quality.status === "completed" && quality.conclusion !== "success" && PASSING.has(quality.conclusion ?? "")) blockers.push(`Quality Checks: ${quality.conclusion}`)
  if (labels.includes("milestone") && latest.find((r) => r.name === "Specification shard coverage")?.conclusion !== "success") blockers.push("milestone PR without full verification")
  return blockers
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sh = (cmd: string, args: string[]) => execFileSync(cmd, args, { encoding: "utf8" }).trim()
  const number = Number(process.argv[2])
  const dry = process.argv.includes("--dry-run")
  if (!Number.isInteger(number) || number <= 0) {
    process.stderr.write("usage: node tools/ci/merge.mts <pr-number> [--dry-run]\n")
    process.exit(2)
  }
  const repo = sh("gh", ["repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner"])
  const view = () => JSON.parse(sh("gh", ["pr", "view", String(number), "--json", "number,state,isDraft,baseRefName,headRefOid,mergeable,labels"])) as PullRequest
  const mainTip = () => {
    sh("git", ["fetch", "--quiet", "origin", "main", `pull/${number}/head`])
    return sh("git", ["rev-parse", "origin/main"])
  }
  const pr = view()
  const main = mainTip()
  let containsMain = false
  try {
    execFileSync("git", ["merge-base", "--is-ancestor", main, pr.headRefOid])
    containsMain = true
  } catch {}
  const runs = (JSON.parse(sh("gh", ["api", "--paginate", "--slurp", `repos/${repo}/commits/${pr.headRefOid}/check-runs?per_page=100`])) as { check_runs: CheckRun[] }[]).flatMap((p) => p.check_runs)
  const blockers = mergeBlockers(pr, runs, { containsMain })
  // Nothing may have moved between the checks and the merge.
  if (!blockers.length && (view().headRefOid !== pr.headRefOid || mainTip() !== main)) blockers.push("head or main moved during the checks; run again")
  if (blockers.length) {
    process.stderr.write(`Not merging #${number} (${pr.headRefOid.slice(0, 7)}):\n${blockers.map((b) => `  ${b}\n`).join("")}`)
    process.exit(1)
  }
  process.stdout.write(`#${number} at ${pr.headRefOid.slice(0, 7)} on main ${main.slice(0, 7)}: ${latestRuns(runs).length} checks passing.\n`)
  if (dry) process.exit(0)
  execFileSync("gh", ["pr", "merge", String(number), "--squash", "--match-head-commit", pr.headRefOid, "--delete-branch"], { stdio: "inherit" })
  process.stdout.write(`Merged #${number}; main is now ${mainTip().slice(0, 7)}. Watch main CI before the next merge.\n`)
}
