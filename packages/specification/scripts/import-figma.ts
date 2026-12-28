// Bootstrap import (ADR S3-15). Writes the initial contracts from the committed Figma
// snapshot and records the bootstrap digest. Run once; afterwards contracts are canonical.
//   node scripts/import-figma.ts --write     first bootstrap only: write contracts (refuses to overwrite any) and the record
//   node scripts/import-figma.ts --record    re-record the bootstrap digest for a new snapshot; never touches contracts
//   node scripts/import-figma.ts --check     verify the importer still reproduces the recorded bootstrap

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { bootstrapOutputs, BOOTSTRAP_RECORD, loadSnapshot } from "../src/bootstrap.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const mode = process.argv[2]
const { snapshot, sha256 } = loadSnapshot(root)
const { files, record } = bootstrapOutputs(snapshot, sha256)

if (mode === "--write") {
  const existing = [...files.keys()].filter((p) => existsSync(join(root, p)))
  if (existing.length) {
    process.stderr.write(`Refusing to overwrite reviewed contracts: ${existing.join(", ")}. Use --record.\n`)
    process.exit(1)
  }
  for (const [path, data] of files) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), JSON.stringify(data, null, 2) + "\n")
  }
  writeFileSync(join(root, BOOTSTRAP_RECORD), JSON.stringify(record, null, 2) + "\n")
  process.stdout.write(`Wrote ${files.size} documents; bootstrap digest ${record.outputDigest}\n`)
} else if (mode === "--record") {
  writeFileSync(join(root, BOOTSTRAP_RECORD), JSON.stringify(record, null, 2) + "\n")
  process.stdout.write(`Recorded bootstrap digest ${record.outputDigest}; contracts untouched\n`)
} else if (mode === "--check") {
  const recorded = JSON.parse(readFileSync(join(root, BOOTSTRAP_RECORD), "utf8")) as typeof record
  const ok = recorded.snapshotSha256 === record.snapshotSha256 && recorded.outputDigest === record.outputDigest
  process.stdout.write(ok ? `Bootstrap reproduced: ${record.outputDigest}\n` : `Bootstrap not reproduced: recorded ${recorded.outputDigest}, got ${record.outputDigest}\n`)
  process.exit(ok ? 0 : 1)
} else {
  process.stderr.write("usage: import-figma --write | --record | --check\n")
  process.exit(2)
}
