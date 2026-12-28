// Regenerates test/fixtures/manifest.json from the materialized cases.
// Run only after an intentional fixture change; the manifest diff is part of review.
//   pnpm --filter @shadgentic/validation fixtures:manifest

import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { caseName, FIXTURES, fixtureCases, loadCase } from "../helpers.ts"

const path = `${FIXTURES}manifest.json`
const previous = JSON.parse(readFileSync(path, "utf8")) as { description: string; source: string }
const cases: Record<string, { files: Record<string, string>; codes: string[] }> = {}
for (const dir of fixtureCases()) {
  const { inputs, codes } = loadCase(dir)
  cases[caseName(dir)] = {
    files: Object.fromEntries(inputs.map((i) => [i.path, createHash("sha256").update(Buffer.from(i.content, "utf8")).digest("hex")])),
    codes,
  }
}
const sorted = Object.fromEntries(Object.entries(cases).sort(([a], [b]) => (a < b ? -1 : 1)))
writeFileSync(path, `${JSON.stringify({ description: previous.description, source: previous.source, cases: sorted }, null, 2)}\n`)
