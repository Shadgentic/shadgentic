// Generates the Step 3c token report into reports/ (not committed).
//   node scripts/report.ts            write reports/token-report.json and print a summary
// Exit code 1 when a configuration value is declared verified without evidence.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { loadFigmaState } from "../src/bootstrap.ts"
import { buildReport } from "../src/report.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const lock = json("upstream.lock.json") as { upstreams: { files: { reproduction: { status: string } }[] }[] }
const files = lock.upstreams.flatMap((u) => u.files)
const componentSource = (component: string) => {
  for (const dir of ["ui", "ai-elements"]) {
    const path = `apps/website/src/components/${dir}/${component}.tsx`
    if (existsSync(join(repo, path))) return { path, text: readFileSync(join(repo, path), "utf8") }
  }
  return undefined
}
const tailwindTheme = createRequire(join(repo, "apps/website/package.json")).resolve("tailwindcss/theme.css")

const report = buildReport({
  snapshot: loadFigmaState(root),
  configuration: json("contracts/configurations/shadgentic.json"),
  tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
  figmaBinding: json("bindings/figma/shadgentic-library.json"),
  codeBinding: json("bindings/code/website.json"),
  globalsCss: readFileSync(join(repo, "apps/website/src/app/globals.css"), "utf8"),
  tailwindThemeCss: readFileSync(tailwindTheme, "utf8"),
  upstreamReproduced: { files: files.length, verified: files.filter((f) => f.reproduction.status === "verified").length },
  componentSource,
  d5Audit: json("evidence/figma/usage/destructive-foreground.json"),
  shadcnOptions: json("evidence/upstream/shadcn-options.json"),
})

mkdirSync(join(root, "reports"), { recursive: true })
writeFileSync(join(root, "reports/token-report.json"), JSON.stringify(report, null, 2) + "\n")

const p = report.parity
const line = (s: string) => process.stdout.write(s + "\n")
const fmt = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(", ")
line(`Snapshot: ${report.snapshot.variables} variables in ${report.snapshot.collections} collections; drift items: ${report.drift.length}`)
for (const m of ["light", "dark"] as const) {
  const r = report.resolution.canonical[m]
  line(`Canonical ${m}: ${r.resolved} resolved, ${r.unresolved} unresolved`)
  line(`  Figma value: ${fmt(p.figma[m].value)}; dependency: ${fmt(p.figma[m].dependency)}`)
  line(`  CSS: match-by-value ${p.css[m]["match-by-value"]}, mismatch ${p.css[m].mismatch}, unverified ${p.css[m].unverified}`)
}
line(`Discrepancies: ${report.discrepancies.map((d) => `${d.id}${"count" in d ? `(${d.count})` : ""}`).join(", ")}`)
const differing = report.optionParity.filter((o) => o.mismatchCount)
line(`shadcn options: ${report.optionParity.length} compared, ${differing.length} differing${differing.length ? ` (${differing.map((o) => `${o.collection} ${o.mode}: ${o.mismatchCount}`).join(", ")})` : ""}`)
for (const e of report.claimErrors) line(`CLAIM ${e}`)
process.exit(report.claimErrors.length ? 1 : 0)
