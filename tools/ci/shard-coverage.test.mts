// node --test tools/ci/shard-coverage.test.mts
import { strict as assert } from "node:assert"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { coverageFailures, type Shard } from "./shard-coverage.mts"

const repo = fileURLToPath(new URL("../..", import.meta.url))
const P = "/home/runner/work/shadgentic/shadgentic/packages/specification/test/"
// Three files, four tests (one name repeated in a file, as an it.each row may be).
const DISCOVERY = [
  { file: `${P}a.test.ts`, name: "a > one" },
  { file: `${P}a.test.ts`, name: "a > two" },
  { file: `${P}b.test.ts`, name: "b > row" },
  { file: `${P}b.test.ts`, name: "b > row" },
  { file: `${P}c.test.ts`, name: "c" },
]
const result = (file: string, status = "passed") => ({
  name: `${P}${file}`,
  status,
  startTime: 0,
  endTime: 1000,
  assertionResults: DISCOVERY.filter((d) => d.file === `${P}${file}`).map((d) => {
    const parts = d.name.split(" > ")
    return { ancestorTitles: parts.slice(0, -1), title: parts.at(-1)!, status }
  }),
})
const shard = (index: number, files: string[], total = 2): Shard => ({
  source: `specification-shard-${index}`,
  shard: { index, total },
  discovery: DISCOVERY,
  report: { success: true, testResults: files.map((f) => result(f)) },
})
const complete = () => [shard(1, ["a.test.ts", "c.test.ts"]), shard(2, ["b.test.ts"])]

test("passes when every discovered test ran exactly once across exactly the declared shards", () => {
  const r = coverageFailures(2, complete())
  assert.deepEqual(r.failures, [])
  assert.deepEqual(r.summary, ["shard 1/2: 2 files, 3 tests, 2.0 s of file time", "shard 2/2: 1 files, 2 tests, 1.0 s of file time", "total: 3 files and 5 tests discovered; 3 files and 5 tests ran"])
})

test("fails when a shard is missing, duplicated, extra or disagrees on the total", () => {
  assert.deepEqual(coverageFailures(2, [shard(1, ["a.test.ts", "b.test.ts", "c.test.ts"])]).failures, ["shards reported [1], expected [1, 2]"])
  assert.ok(coverageFailures(2, [...complete(), shard(2, [])]).failures.includes("shards reported [1, 2, 2], expected [1, 2]"))
  assert.ok(coverageFailures(2, [...complete(), shard(3, [], 3)]).failures.includes("specification-shard-3: shard 3/3, expected a total of 2"))
  assert.deepEqual(coverageFailures(2, []).failures, ["shards reported [], expected [1, 2]"])
  assert.deepEqual(coverageFailures(0, complete()).failures, ["invalid shard count 0"])
})

test("fails when a file ran in no shard or in two, or a file ran that was not discovered", () => {
  assert.deepEqual(coverageFailures(2, [shard(1, ["a.test.ts"]), shard(2, ["b.test.ts"])]).failures, ["test/c.test.ts: ran in no shard, expected exactly one", "test/c.test.ts :: c: ran 0 time(s), discovered 1"])
  assert.deepEqual(coverageFailures(2, [shard(1, ["a.test.ts", "c.test.ts"]), shard(2, ["b.test.ts", "c.test.ts"])]).failures, ["test/c.test.ts: ran in shards 1, 2, expected exactly one", "test/c.test.ts :: c: ran 2 time(s), discovered 1"])
  const extra = complete()
  extra[1]!.report.testResults.push({ name: `${P}d.test.ts`, status: "passed", assertionResults: [{ ancestorTitles: [], title: "d", status: "passed" }] })
  assert.deepEqual(coverageFailures(2, extra).failures, ["test/d.test.ts: ran but was not discovered", "test/d.test.ts :: d: ran 1 time(s) but was not discovered"])
})

test("fails when a test case is omitted, repeated, failed or skipped, or a report is unsuccessful", () => {
  const omitted = complete()
  omitted[1]!.report.testResults[0]!.assertionResults.pop()
  assert.deepEqual(coverageFailures(2, omitted).failures, ["test/b.test.ts :: b > row: ran 1 time(s), discovered 2"])
  const skipped = complete()
  skipped[0]!.report.testResults[0]!.assertionResults[1]!.status = "skipped"
  assert.deepEqual(coverageFailures(2, skipped).failures, ["test/a.test.ts :: a > two: skipped in shard 1"])
  const failed = complete()
  failed[1]!.report = { success: false, testResults: [result("b.test.ts", "failed")] }
  assert.deepEqual(coverageFailures(2, failed).failures, ["specification-shard-2: the Vitest report is not successful", "test/b.test.ts: failed in shard 2", "test/b.test.ts :: b > row: failed in shard 2", "test/b.test.ts :: b > row: failed in shard 2"])
})

test("fails when shards discovered different tests or nothing was discovered", () => {
  const differing = complete()
  differing[1]!.discovery = DISCOVERY.slice(1)
  assert.deepEqual(coverageFailures(2, differing).failures, ["specification-shard-2: discovered different tests than specification-shard-1"])
  const empty = [shard(1, []), shard(2, [])].map((s) => ({ ...s, discovery: [] }))
  assert.deepEqual(coverageFailures(2, empty).failures, ["no specification tests were discovered"])
})

test("the command reads shard directories and exits non-zero on incomplete or missing results", () => {
  const dir = mkdtempSync(join(tmpdir(), "shard-coverage-"))
  try {
    const write = (s: Shard) => {
      mkdirSync(join(dir, s.source))
      for (const [f, v] of [["shard.json", s.shard], ["discovery.json", s.discovery], ["report.json", s.report]] as const) writeFileSync(join(dir, s.source, f), JSON.stringify(v))
    }
    const run = (count: string, d = dir) => spawnSync(process.execPath, [join(repo, "tools/ci/shard-coverage.mts"), count, d], { encoding: "utf8" }).status
    const [one, two] = complete()
    write(one!)
    assert.equal(run("2"), 1)
    write(two!)
    assert.equal(run("2"), 0)
    assert.equal(run("3"), 1)
    rmSync(join(dir, two!.source, "report.json"))
    assert.equal(run("2"), 1)
    assert.equal(run("2", join(dir, "absent")), 1)
    // A single downloaded artifact is extracted without its own directory: still read, and still incomplete.
    const single = spawnSync(process.execPath, [join(repo, "tools/ci/shard-coverage.mts"), "2", join(dir, one!.source)], { encoding: "utf8" })
    assert.equal(single.status, 1)
    assert.match(single.stderr, /^shards reported \[1\], expected \[1, 2\]$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("the workflow runs the specification suite only in the declared shards, and the gates check their coverage", () => {
  const yml = readFileSync(join(repo, ".github/workflows/ci.yml"), "utf8")
  const job = (name: string) => {
    const start = yml.indexOf(`\n  ${name}:\n`)
    assert.ok(start >= 0, `job ${name} exists`)
    const next = yml.slice(start + 1).search(/\n  [a-z][a-z-]*:\n/)
    return next < 0 ? yml.slice(start) : yml.slice(start, start + 1 + next)
  }
  const shards = job("specification-tests")
  const matrix = /shard: \[([^\]]*)\]/.exec(shards)![1]!.split(",").map((s) => Number(s.trim()))
  const count = Number(/shard-coverage\.mts (\d+) shards/.exec(job("specification-coverage"))![1])
  assert.deepEqual(matrix, Array.from({ length: count }, (_, i) => i + 1))
  assert.match(shards, /name: Specification tests \(\$\{\{ matrix\.shard \}\}\/\d+\)/)
  assert.equal(Number(/\(\$\{\{ matrix\.shard \}\}\/(\d+)\)/.exec(shards)![1]), count)
  assert.match(shards, /pnpm test --filter=@shadgentic\/specification -- --shard=\$\{\{ matrix\.shard \}\}\/\$\{\{ strategy\.job-total \}\} /)
  assert.match(shards, /vitest list --no-staticParse --json=/)
  assert.match(shards, /name: specification-shard-\$\{\{ matrix\.shard \}\}/)
  assert.match(shards, /if-no-files-found: error/)
  assert.match(job("specification-coverage"), /needs: \[classify, specification-tests\]/)
  assert.match(job("specification-coverage"), /pattern: specification-shard-\*/)
  // The suite runs nowhere else: the Tests job excludes the package, and no other job runs its tests.
  assert.match(job("tests"), /pnpm test --concurrency=2 --filter=!@shadgentic\/specification\n/)
  for (const name of ["static", "specification", "documentation", "quality"]) assert.doesNotMatch(job(name), /pnpm test|vitest/)
})
