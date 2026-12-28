// node --test tools/ci/merge.test.mts
import { strict as assert } from "node:assert"
import { test } from "node:test"
import { latestRuns, mergeBlockers, type CheckRun, type PullRequest } from "./merge.mts"

const pr: PullRequest = { number: 1, state: "OPEN", isDraft: false, baseRefName: "main", headRefOid: "a".repeat(40), mergeable: "MERGEABLE", labels: [] }
const run = (name: string, conclusion: string | null = "success", status = "completed", started_at = "2026-12-10T00:00:00Z"): CheckRun => ({ name, conclusion, status, started_at })
const green = [run("Verification level"), run("Static checks"), run("Tests"), run("Specification shard coverage"), run("Quality Checks")]
const ok = { containsMain: true }

test("merges only a clean, current, fully green PR", () => {
  assert.deepEqual(mergeBlockers(pr, green, ok), [])
  assert.deepEqual(mergeBlockers(pr, [...green.slice(0, 3), run("Specification tests (1/2)", "skipped"), run("Quality Checks")], ok), [])
})

test("refuses governance, state and base problems", () => {
  assert.deepEqual(mergeBlockers({ ...pr, isDraft: true }, green, ok), ["draft"])
  assert.deepEqual(mergeBlockers({ ...pr, labels: [{ name: "needs-founder" }] }, green, ok), ["labelled needs-founder"])
  assert.deepEqual(mergeBlockers({ ...pr, state: "MERGED" }, green, ok), ["state is MERGED"])
  assert.deepEqual(mergeBlockers({ ...pr, baseRefName: "release" }, green, ok), ["base is release, not main"])
  assert.deepEqual(mergeBlockers({ ...pr, mergeable: "CONFLICTING" }, green, ok), ["mergeable is CONFLICTING"])
  assert.deepEqual(mergeBlockers(pr, green, { containsMain: false }), ["head does not contain the current main tip (update the branch, then wait for CI)"])
})

test("never bypasses a failed, pending, cancelled or missing check", () => {
  assert.deepEqual(mergeBlockers(pr, [...green.slice(0, 4), run("Quality Checks", "failure")], ok), ["Quality Checks: failure"])
  assert.deepEqual(mergeBlockers(pr, [...green, run("Tests", null, "in_progress", "2026-12-10T01:00:00Z")], ok), ["Tests: in_progress"])
  assert.deepEqual(mergeBlockers(pr, [...green, run("Static checks", "cancelled", "completed", "2026-12-10T01:00:00Z")], ok), ["Static checks: cancelled"])
  assert.deepEqual(mergeBlockers(pr, green.slice(0, 4), ok), ["Quality Checks: missing"])
  assert.deepEqual(mergeBlockers(pr, [...green.slice(0, 4), run("Quality Checks", "skipped")], ok), ["Quality Checks: skipped"])
  assert.deepEqual(mergeBlockers(pr, [], ok), ["no check runs on the head commit", "Quality Checks: missing"])
})

test("a re-run supersedes the failed attempt it replaces (billing-blocked jobs re-run green)", () => {
  const rerun = [...green.slice(0, 4), run("Quality Checks", "failure", "completed", "2026-12-09T00:00:00Z"), run("Quality Checks", "success", "completed", "2026-12-10T05:00:00Z")]
  assert.equal(latestRuns(rerun).find((r) => r.name === "Quality Checks")!.conclusion, "success")
  assert.deepEqual(mergeBlockers(pr, rerun, ok), [])
})

test("a CI run superseded by a newer CI run on the same head no longer counts; other suites always do", () => {
  const suite = (id: number) => (r: CheckRun): CheckRun => ({ ...r, check_suite: { id } })
  const cancelled = [run("Quality Checks", "failure"), run("Specification tests (${{ matrix.shard }}/2)", "cancelled"), run("Tests", "cancelled")].map(suite(1))
  const fresh = green.map(suite(2))
  assert.deepEqual(mergeBlockers(pr, [...cancelled, ...fresh], ok), [])
  // A failing check in a suite without the gate job (another app or workflow) still blocks.
  assert.deepEqual(mergeBlockers(pr, [...cancelled, ...fresh, suite(3)(run("Vercel", "failure"))], ok), ["Vercel: failure"])
  // The newest CI run decides: a failure there blocks even if an older run passed.
  assert.deepEqual(mergeBlockers(pr, [...green.map(suite(1)), ...[...green.slice(0, 4), run("Quality Checks", "failure")].map(suite(2))], ok), ["Quality Checks: failure"])
})

test("a milestone PR requires the full level", () => {
  const appLevel = green.map((r) => (r.name === "Specification shard coverage" ? run(r.name, "skipped") : r))
  assert.deepEqual(mergeBlockers({ ...pr, labels: [{ name: "milestone" }] }, appLevel, ok), ["milestone PR without full verification"])
  assert.deepEqual(mergeBlockers({ ...pr, labels: [{ name: "milestone" }] }, green, ok), [])
})
