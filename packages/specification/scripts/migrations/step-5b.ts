// One-off, reviewed migration for Step 5b: the usage examples the Button contract lists. The
// examples themselves are website-owned modules keyed by these ids (ADR S5-9). Idempotent.
//   node scripts/migrations/step-5b.ts

import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const path = join(fileURLToPath(new URL("../..", import.meta.url)), "contracts/components/button.json")
const button = JSON.parse(readFileSync(path, "utf8"))
button.examples = ["example.basic", "example.variants", "example.sizes", "example.with-icon", "example.icon-only", "example.render-as-link"]
writeFileSync(path, JSON.stringify(button, null, 2) + "\n")
process.stdout.write(`Button examples: ${button.examples.length}\n`)
