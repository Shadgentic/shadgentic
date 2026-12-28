// Scans a production build (.next, excluding caches) for data that is not in the public
// documentation dataset: internal markers, private identifier shapes and Shadgentic ids that
// the public dataset does not contain. Static assets and client bundles included.
//   node scripts/check-public-build.ts

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { publicIds, findUnpublished } from "../src/lib/docs/build-scan.ts"

const site = fileURLToPath(new URL("..", import.meta.url))
const build = join(site, ".next")
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (n === "cache" || n === "dev") return []
    return statSync(p).isDirectory() ? walk(p) : /\.(js|html|json|rsc|txt|css|map|segment)$|\.body$/.test(n) ? [p] : []
  })
const dataset = JSON.parse(readFileSync(join(site, "../../packages/docs/generated/public/dataset.json"), "utf8"))
const allowed = publicIds(dataset)
const files = walk(build)
const findings = files.flatMap((f) => findUnpublished(relative(site, f), readFileSync(f, "utf8"), allowed))
for (const f of findings) process.stderr.write(`${f}\n`)
process.stdout.write(`${findings.length ? "FAILED" : "OK"}: scanned ${files.length} build files; ${findings.length} finding(s); ${allowed.size} public ids allowed\n`)
process.exit(findings.length ? 1 : 0)
