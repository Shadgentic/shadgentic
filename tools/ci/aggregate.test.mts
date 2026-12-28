// node --test tools/ci/aggregate.test.mts
import { strict as assert } from "node:assert"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { gateFailures, LEVEL_JOBS, levelFailures } from "./aggregate.mts"

const JOBS = ["static", "tests", "specification", "documentation"]
const ok = Object.fromEntries(JOBS.map((j) => [j, { result: "success" }]))
const repo = fileURLToPath(new URL("../..", import.meta.url))

test("passes only when every mandatory job succeeded", () => {
  assert.deepEqual(gateFailures(ok, JOBS), [])
})

for (const result of ["failure", "cancelled", "skipped", ""]) {
  test(`fails when a mandatory job is ${result || "without a result"}`, () => {
    assert.deepEqual(gateFailures({ ...ok, tests: { result } }, JOBS), [`tests: ${result}`])
  })
}

test("fails when a mandatory job is missing, undeclared or nothing is required", () => {
  const { tests: _t, ...rest } = ok
  assert.deepEqual(gateFailures(rest, JOBS), ["tests: missing"])
  assert.deepEqual(gateFailures({ ...ok, extra: { result: "success" } }, JOBS), ["extra: not declared as mandatory"])
  assert.deepEqual(gateFailures({}, []), ["no mandatory jobs were declared"])
})

test("the command exits non-zero unless all succeed, and on malformed input", () => {
  const run = (needs: string | undefined) => spawnSync(process.execPath, [join(repo, "tools/ci/aggregate.mts"), ...JOBS], { env: { ...process.env, NEEDS: needs }, encoding: "utf8" }).status
  assert.equal(run(JSON.stringify(ok)), 0)
  assert.equal(run(JSON.stringify({ ...ok, documentation: { result: "cancelled" } })), 1)
  assert.equal(run("not json"), 1)
  assert.equal(run(undefined), 1)
})

test("the level gate requires its level's jobs and that every other job was skipped", () => {
  const all = Object.fromEntries(LEVEL_JOBS.full!.map((j) => [j, { result: "success" }]))
  assert.deepEqual(levelFailures(all, "full"), [])
  const app = { ...all, "specification-tests": { result: "skipped" }, "specification-coverage": { result: "skipped" }, specification: { result: "skipped" }, documentation: { result: "skipped" }, browser: { result: "skipped" } }
  assert.deepEqual(levelFailures(app, "app"), [])
  // After a merge, main runs the quick checks only.
  assert.deepEqual(levelFailures(app, "main"), [])
  assert.deepEqual(levelFailures({ ...app, browser: { result: "success" } }, "main"), ["browser: success (not part of level main; must be skipped)"])
  assert.deepEqual(levelFailures({ ...app, tests: { result: "skipped" } }, "app"), ["tests: skipped"])
  assert.deepEqual(levelFailures({ ...app, specification: { result: "failure" } }, "app"), ["specification: failure (not part of level app; must be skipped)"])
  assert.deepEqual(levelFailures(app, "full"), ["specification-tests: skipped", "specification-coverage: skipped", "specification: skipped", "documentation: skipped", "browser: skipped"])
  assert.deepEqual(levelFailures({ ...app, classify: { result: "failure" } }, "docs").slice(0, 1), ["classify: failure"])
  assert.deepEqual(levelFailures(all, ""), ['unknown verification level ""'])
  assert.deepEqual(levelFailures(all, "constructor"), ['unknown verification level "constructor"'])
})

test("the workflow gate needs every other job, checks the classified level, and always runs", () => {
  const yml = readFileSync(join(repo, ".github/workflows/ci.yml"), "utf8")
  const jobs = [...yml.slice(yml.indexOf("\njobs:")).matchAll(/^  ([a-z][a-z-]*):$/gm)].map((m) => m[1]!)
  const gate = yml.slice(yml.indexOf("\n  quality:"))
  const needs = /needs: \[([^\]]*)\]/.exec(gate)![1]!.split(",").map((s) => s.trim())
  const others = jobs.filter((j) => j !== "quality").sort()
  assert.deepEqual([...needs].sort(), others)
  assert.deepEqual([...LEVEL_JOBS.full!].sort(), others)
  assert.match(gate, /aggregate\.mts --level "\$LEVEL"/)
  assert.match(gate, /LEVEL: \$\{\{ needs\.classify\.outputs\.level \}\}/)
  assert.match(gate, /if: \$\{\{ always\(\) \}\}/)
  assert.match(gate, /name: Quality Checks/)
  // Every job a lower level skips is conditioned on the classified level.
  for (const job of others.filter((j) => !LEVEL_JOBS.docs!.includes(j))) {
    const body = yml.slice(yml.indexOf(`\n  ${job}:`) + 1).split(/\n  [a-z]/)[0]!
    assert.match(body, /if: \$\{\{ needs\.classify\.outputs\.level == /, job)
  }
})
