// CI check (offline): verifies local upstream-derived files against the lock.
//   pnpm upstream:verify

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { loadLock, verifyLock } from "../src/lock.ts"

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../../..")
const LOCK = "packages/specification/upstream.lock.json"
const { lock, findings: schemaFindings } = loadLock(root, LOCK)
const findings = lock
  ? verifyLock(root, lock, {
      lockedDirectories: ["apps/website/src/components/ui", "apps/website/src/components/ai-elements"],
      pnpmLock: readFileSync(join(root, "pnpm-lock.yaml"), "utf8"),
    })
  : schemaFindings
for (const f of findings) process.stdout.write(`${f.code} ${f.path}: ${f.message}\n`)
const files = lock?.upstreams.reduce((n, u) => n + u.files.length, 0) ?? 0
process.stdout.write(findings.length ? `${findings.length} finding(s).\n` : `Upstream lock verified: ${files} file(s).\n`)
process.exit(findings.length ? 1 : 0)
