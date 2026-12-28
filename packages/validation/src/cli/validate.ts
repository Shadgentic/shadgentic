#!/usr/bin/env node
// File-system adapter for the validator. Usage:
//   node src/cli/validate.ts <file-or-dir>... [--json] [--require-documents]
// Exit codes: 0 no errors, 1 validation errors (or no documents with --require-documents),
// 2 usage error.

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { validateDocuments, type InputDocument } from "../index.ts"

const args = process.argv.slice(2)
const json = args.includes("--json")
const requireDocuments = args.includes("--require-documents")
const targets = args.filter((a) => !a.startsWith("--"))
if (targets.length === 0) {
  process.stderr.write("usage: validate <file-or-dir>... [--json] [--require-documents]\n")
  process.exit(2)
}

const files: string[] = []
const collect = (p: string): void => {
  const st = statSync(p)
  if (st.isDirectory()) for (const name of readdirSync(p).sort()) collect(join(p, name))
  else if (p.endsWith(".json")) files.push(p)
}
for (const t of targets) collect(t)

const inputs: InputDocument[] = files.map((f) => ({
  path: relative(process.cwd(), f).split(sep).join("/"),
  // Decode strictly so invalid UTF-8 fails instead of becoming replacement characters.
  content: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(f)),
}))
const report = validateDocuments(inputs)

if (json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
else {
  for (const d of report.diagnostics) {
    process.stdout.write(`${d.path}#${d.pointer} ${d.severity} ${d.code} ${d.message}\n`)
  }
  process.stdout.write(
    report.summary.documents === 0
      ? "No contract documents were validated.\n"
      : `${report.summary.documents} document(s), ${report.summary.errors} error(s), ${report.summary.warnings} warning(s). Conformance: ${report.conformance}.\n`,
  )
}
const empty = report.summary.documents === 0
if (empty && requireDocuments) process.stderr.write("--require-documents: no contract documents found.\n")
process.exit(report.summary.errors > 0 || (empty && requireDocuments) ? 1 : 0)
