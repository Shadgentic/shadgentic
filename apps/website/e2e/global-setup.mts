// Collects the browser cases once for every test (packages/specification/scripts/browser-cases.ts),
// so parallel tests don't each run every parity report.
import { execFileSync } from "node:child_process"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

export default function globalSetup() {
  const repo = fileURLToPath(new URL("../../..", import.meta.url))
  const file = join(mkdtempSync(join(tmpdir(), "sg-browser-cases-")), "cases.json")
  execFileSync(process.execPath, [join(repo, "packages/specification/scripts/browser-cases.ts"), file], { cwd: repo, stdio: "inherit" })
  process.env.SG_BROWSER_CASES = file
}
