import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { parseStrictJson, type JsonValue } from "@shadgentic/contracts"
import type { InputDocument } from "../src/index.ts"
import { applyPatch, type PatchOperation } from "./support/json-patch.ts"

export const FIXTURES = fileURLToPath(new URL("./fixtures/", import.meta.url))
const BASES = join(FIXTURES, "bases")
const SAFE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/
const SAFE_FILE = /^[a-z0-9]+(-[a-z0-9]+)*\.json$/

/**
 * Case directories, sorted. A case is either literal (files plus expected.json, used for
 * inputs that are not valid JSON) or derived (case.json: a shared base plus per-file
 * operations). Base directories are not cases.
 */
export function fixtureCases(): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    const names = readdirSync(dir).sort()
    if (names.includes("expected.json") || names.includes("case.json")) out.push(dir)
    for (const n of names) {
      const p = join(dir, n)
      if (p !== BASES && statSync(p).isDirectory()) walk(p)
    }
  }
  walk(FIXTURES)
  return out
}

const decode = (bytes: Buffer) => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes)

function strictJson(text: string, where: string): JsonValue {
  const r = parseStrictJson(text)
  if (!r.ok) throw new Error(`${where}: ${r.issues.map((i) => i.message).join("; ")}`)
  return r.value
}

type FileSpec = { patch: PatchOperation[] } | { content: JsonValue } | { remove: true }
interface CaseFile {
  base: string
  files: Record<string, FileSpec>
  expected: { codes: string[] }
}

export function loadCase(dir: string): { inputs: InputDocument[]; codes: string[] } {
  const names = readdirSync(dir)
  if (!names.includes("case.json")) {
    const inputs = names
      .filter((n) => n.endsWith(".json") && n !== "expected.json")
      .sort()
      .map((n) => ({ path: n, content: decode(readFileSync(join(dir, n))) }))
    const { codes } = JSON.parse(readFileSync(join(dir, "expected.json"), "utf8")) as { codes: string[] }
    return { inputs, codes }
  }

  const spec = strictJson(readFileSync(join(dir, "case.json"), "utf8"), `${dir}/case.json`) as unknown as CaseFile
  if (!SAFE_NAME.test(spec.base)) throw new Error(`Invalid base name "${spec.base}".`)
  const docs = new Map<string, JsonValue>()
  for (const f of readdirSync(join(BASES, spec.base)).sort()) {
    docs.set(f, strictJson(readFileSync(join(BASES, spec.base, f), "utf8"), `bases/${spec.base}/${f}`))
  }
  for (const [file, op] of Object.entries(spec.files)) {
    if (!SAFE_FILE.test(file)) throw new Error(`Invalid fixture file name "${file}".`)
    if ("remove" in op) {
      if (!docs.delete(file)) throw new Error(`Cannot remove "${file}": not in base "${spec.base}".`)
    } else if ("content" in op) {
      if (docs.has(file)) throw new Error(`Cannot add "${file}": already in base "${spec.base}".`)
      docs.set(file, op.content)
    } else {
      const base = docs.get(file)
      if (base === undefined) throw new Error(`Cannot patch "${file}": not in base "${spec.base}".`)
      docs.set(file, applyPatch(base, op.patch))
    }
  }
  const inputs = [...docs]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([path, doc]) => ({ path, content: `${JSON.stringify(doc, null, 2)}\n` }))
  return { inputs, codes: spec.expected.codes }
}

/** Writes a case's materialized inputs to a fresh temporary directory (for CLI tests). */
export function materializeCase(dir: string): string {
  const out = mkdtempSync(join(tmpdir(), "sg-case-"))
  for (const input of loadCase(dir).inputs) writeFileSync(join(out, input.path), input.content)
  return out
}

export const caseName = (dir: string) => relative(FIXTURES, dir).split("\\").join("/")
