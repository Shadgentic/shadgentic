// Generates the static Button code parity report into reports/ (not committed).
//   node scripts/button-report.ts
// Exit code 1 when the static engine cannot interpret a compiled selector (incomplete evidence),
// or when the memoized report differs from the uncached reference report (ADR S5-47).

import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { buildButtonParity } from "../src/button-parity.ts"
import { loadButtonCode } from "../src/code/button-code.ts"
import { loadButtonInputs } from "../src/parity-evidence.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const inputs = { ...loadButtonInputs(root), code: await loadButtonCode(repo) }
const stats = { requests: 0, evaluations: 0, assignments: 0, comparisons: 0, uniqueComparisons: 0 }
const report = buildButtonParity(inputs, { stats })
const matchesReference = JSON.stringify(buildButtonParity(inputs, { memoize: false })) === JSON.stringify(report)
mkdirSync(join(root, "reports"), { recursive: true })
writeFileSync(join(root, "reports/button-parity.json"), JSON.stringify(report, null, 2) + "\n")
const line = (s: string) => process.stdout.write(s + "\n")
line(`Button static code parity: ${report.coverage.assignments} assignments, ${report.coverage.comparisons} comparisons`)
line(`  value: ${Object.entries(report.value).map(([k, v]) => `${k} ${v}`).join(", ")}`)
line(`  dependency: ${Object.entries(report.dependency).map(([k, v]) => `${k} ${v}`).join(", ")}`)
line(`  issue groups: ${report.issues.length}; unsupported selectors: ${report.unsupportedSelectors.length}`)
line(`  memoized: ${stats.evaluations} of ${stats.requests} CSS evaluations, ${stats.uniqueComparisons} of ${stats.comparisons} comparisons; ${matchesReference ? "identical to" : "DIFFERS FROM"} the uncached reference`)
process.exit(report.unsupportedSelectors.length || !matchesReference ? 1 : 0)
