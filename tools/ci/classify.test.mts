// node --test tools/ci/classify.test.mts
import { strict as assert } from "node:assert"
import { spawnSync } from "node:child_process"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { changedApps, classify, leafApps, type Workspace } from "./classify.mts"

const repo = fileURLToPath(new URL("../..", import.meta.url))
const ws = (extra: Record<string, { name: string; deps: string[] }> = {}): Workspace => ({
  packages: new Map(Object.entries({
    "packages/specification": { name: "@shadgentic/specification", deps: [] },
    "apps/website": { name: "@shadgentic/website", deps: ["@shadgentic/docs"] },
    "apps/studio": { name: "@shadgentic/studio", deps: ["@shadgentic/specification"] },
    ...extra,
  })),
})

test("prose under docs/ alone is docs", () => {
  assert.deepEqual(classify(["docs/discovery/0045-x.md", "docs/specs/a/b.md"], ws()), { level: "docs", reasons: [] })
})

test("leaf-app sources (with or without prose) are app", () => {
  assert.equal(classify(["apps/studio/src/page.tsx", "docs/plans/x.md"], ws()).level, "app")
  assert.equal(classify(["apps/studio/src/page.tsx", "docs/plans/x.md"], ws(), ["milestone"]).level, "full")
  assert.equal(classify(["docs/plans/x.md"], ws(), ["other"]).level, "docs")
  assert.deepEqual(changedApps(["apps/studio/src/page.tsx", "docs/plans/x.md"]), ["apps/studio"])
})

test("a route folder with dots in its name is a leaf-app source; a .. path segment is not", () => {
  assert.equal(classify(["apps/studio/src/app/components/[[...name]]/page.tsx"], ws()).level, "app")
  assert.equal(classify(["apps/studio/../packages/specification/src/a.ts"], ws()).level, "full")
  assert.equal(classify(["docs/plans/../../packages/x.md"], ws()).level, "full")
})

test("everything else is full: code, tracking, generated inputs, manifests, lockfile, the website, unknown paths", () => {
  for (const p of ["packages/specification/src/a.ts", "docs/tracking/outstanding.json", "docs/tracking/outstanding.md", "docs/benchmarks/x.json", "docs/licensing.md", "README.md", "apps/studio/package.json", "pnpm-lock.yaml", "apps/website/src/app/page.tsx", ".github/workflows/ci.yml", "tools/ci/classify.mts", "apps/figma-plugin/src/a.ts"]) {
    assert.equal(classify([p], ws()).level, "full", p)
  }
  assert.equal(classify(["docs/specs/a.md", "turbo.json"], ws()).level, "full")
})

test("an app another workspace package depends on is not a leaf", () => {
  const w = ws({ "packages/x": { name: "@shadgentic/x", deps: ["@shadgentic/studio"] } })
  assert.deepEqual(leafApps(w), [])
  assert.equal(classify(["apps/studio/src/page.tsx"], w).level, "full")
})

test("no changed paths, and malformed or missing commits, are full", () => {
  assert.equal(classify([], ws()).level, "full")
  const run = (...args: string[]) => spawnSync(process.execPath, [join(repo, "tools/ci/classify.mts"), ...args], { env: { ...process.env, GITHUB_EVENT_NAME: "pull_request", GITHUB_OUTPUT: "" }, encoding: "utf8" }).stdout
  assert.match(run(), /^Verification level: full/)
  assert.match(run("abc", "def"), /^Verification level: full/)
  const push = spawnSync(process.execPath, [join(repo, "tools/ci/classify.mts")], { env: { ...process.env, GITHUB_EVENT_NAME: "push", GITHUB_OUTPUT: "" }, encoding: "utf8" }).stdout
  assert.match(push, /^Verification level: main/)
})
