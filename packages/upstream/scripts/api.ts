// Prints the extracted API of files (canonical JSON), for review and lock maintenance.
//   pnpm --filter @shadgentic/upstream api <file>...

import { readFileSync } from "node:fs"
import { apiDigest, extractApi } from "../src/extract-api.ts"

for (const file of process.argv.slice(2)) {
  const api = extractApi(file, readFileSync(file, "utf8"))
  process.stdout.write(`${JSON.stringify({ file, digest: apiDigest(api), ...api }, null, 2)}\n`)
}
