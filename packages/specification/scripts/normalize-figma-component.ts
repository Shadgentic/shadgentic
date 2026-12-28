// Normalizes a read-only component-set capture (src/parity/figma/capture.ts, run through the
// Desktop Bridge) into the committed evidence snapshot. Run manually after a capture; never in CI.
//   node scripts/normalize-figma-component.ts <capture.json> <capturedAt> [--allow-incomplete]
// An incomplete capture (variants not exactly the cartesian product of the variant options)
// fails unless --allow-incomplete, in which case the gaps are recorded in `completeness`.

import { createHash } from "node:crypto"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { loadSnapshot } from "../src/bootstrap.ts"
import { normalizeCapture, snapshotFileName } from "../src/parity/figma/normalize.ts"

const [capturePath, capturedAt] = process.argv.slice(2)
if (!capturePath || !capturedAt) {
  process.stderr.write("usage: normalize-figma-component <capture.json> <capturedAt> [--allow-incomplete]\n")
  process.exit(2)
}
const root = fileURLToPath(new URL("..", import.meta.url))
const raw = readFileSync(capturePath)
const capture = (JSON.parse(raw.toString("utf8")) as Record<string, any>).result
const { snapshot: variables } = loadSnapshot(root)
const { snapshot, completeness } = normalizeCapture(capture, {
  capturedAt,
  rawCaptureSha256: createHash("sha256").update(raw).digest("hex"),
  // The captured variables and those added since (agreed values), so a variable created after the capture is named.
  variableNames: new Map([...variables.variables, ...((JSON.parse(readFileSync(join(root, "evidence/figma/agreed-values.json"), "utf8")) as { added?: { variables: typeof variables.variables } }).added?.variables ?? [])].map((v) => [v.private.variableId, `${v.collection}/${v.name}`])),
  variableSnapshot: "evidence/figma/variables.snapshot.json",
})
if (!completeness.cartesian && !process.argv.includes("--allow-incomplete")) {
  throw new Error(`Incomplete capture: ${completeness.missing?.length ?? 0} missing, ${completeness.duplicates?.length ?? 0} duplicated, ${completeness.variants}/${completeness.expected}`)
}
mkdirSync(join(root, "evidence/figma/components"), { recursive: true })
writeFileSync(join(root, "evidence/figma/components", snapshotFileName(capture.set.name)), JSON.stringify(snapshot, null, 1) + "\n")
process.stdout.write(`${completeness.variants} variants; unresolved variables: ${completeness.unresolvedVariables}\n`)
