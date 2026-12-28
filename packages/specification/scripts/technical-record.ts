// Button technical equivalence across report formats (docs/specs/migration-6b-0.md).
//   node scripts/technical-record.ts --capture <reports-dir>   write golden/technical-6b-0-pre.json from reports
//   node scripts/technical-record.ts --check                   run button:report and button:figma, compare
// The pre-migration record was captured from the reports of main 345ab57 (report version 1).

import { spawnSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { technicalRecord } from "../src/technical-record.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const RECORD = join(root, "golden/technical-6b-0-pre.json")
const args = process.argv.slice(2)
const read = (dir: string) => {
  const json = (f: string) => JSON.parse(readFileSync(join(dir, f), "utf8"))
  return technicalRecord({ code: json("button-parity.json"), figma: json("button-figma-parity.json"), corrections: json("figma-corrections.json") })
}

if (args[0] === "--capture") {
  const record = { captured: { from: "main 345ab57 (report version 1)", by: "button:report and button:figma" }, ...read(args[1]!) }
  writeFileSync(RECORD, JSON.stringify(record, null, 2) + "\n")
  process.stdout.write(`Captured ${RECORD}\n`)
  process.exit(0)
}
for (const s of ["scripts/button-report.ts", "scripts/button-figma-report.ts"]) {
  const r = spawnSync(process.execPath, [s], { cwd: root, encoding: "utf8" })
  if (r.status !== 0) throw new Error(`${s} failed:\n${r.stderr}`)
}
const want = JSON.parse(readFileSync(RECORD, "utf8"))
const got = read(join(root, "reports"))
const flat = (o: Record<string, any>, at = ""): [string, unknown][] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${at}${k}.`) : [[`${at}${k}`, v] as [string, unknown]]))
const expected = new Map(flat({ counts: want.counts, sections: want.sections }))
const actual = new Map(flat(got))
const errors = [...expected].filter(([k, v]) => actual.get(k) !== v).map(([k]) => `${k} changed`).concat([...actual.keys()].filter((k) => !expected.has(k)).map((k) => `${k} is new`))
for (const e of errors) process.stderr.write(`${e}\n`)
process.stdout.write(errors.length ? `Technical regression: ${errors.length} difference(s)\n` : `Technical equivalence OK: ${expected.size} sections and counts match the pre-migration record\n`)
process.exit(errors.length ? 1 : 0)
