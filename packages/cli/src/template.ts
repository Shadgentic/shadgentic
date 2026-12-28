// The design system a company repository starts from (M6): the reference specification's contracts
// and bindings and its recorded Figma variables, without what identifies Shadgentic's own Figma
// library (its file key and library variable keys). A company's own identifiers are recorded when it
// registers its copy of the Figma library. Built into the package at build time.

import { cpSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { sha256Hex } from "@shadgentic/contracts"
import { withAgreedValues, type AgreedValues, type Snapshot } from "@shadgentic/tokens"

type Obj = Record<string, unknown>

export const SNAPSHOT = "evidence/figma/variables.snapshot.json"
export const AGREED = "evidence/figma/agreed-values.json"

/**
 * Removes what identifies Shadgentic's own library: every `fileKey` and every library variable `key`
 * under a `private` member, at any depth. File-local identifiers (variable and component property
 * ids) stay: a duplicated Figma file keeps them, and validation resolves identities through them.
 */
export function withoutLibraryIdentity<T>(value: T, inPrivate = false): T {
  if (Array.isArray(value)) return value.map((v) => withoutLibraryIdentity(v, inPrivate)) as T
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value as Obj)
        .filter(([k]) => !(inPrivate && (k === "fileKey" || k === "key")))
        .map(([k, v]) => [k, withoutLibraryIdentity(v, inPrivate || k === "private")] as const)
        // A private member left empty (only the file key) is dropped: an unregistered library.
        .filter(([k, v]) => !(k === "private" && v && typeof v === "object" && !Object.keys(v).length)),
    ) as T
  return value
}

const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]))

/** Writes the template specification from `specification` (the reference) into `out`. */
export function makeTemplate(specification: string, out: string): void {
  for (const dir of ["contracts", "bindings"]) {
    for (const f of files(join(specification, dir)).filter((p) => p.endsWith(".json"))) {
      const target = join(out, relative(specification, f))
      mkdirSync(dirname(target), { recursive: true })
      const doc = JSON.parse(readFileSync(f, "utf8")) as Obj
      writeFileSync(target, `${JSON.stringify(dir === "bindings" ? withoutLibraryIdentity(doc) : doc, null, 2)}\n`)
    }
  }
  // The template's capture is the reference's recorded Figma state: its snapshot with the values and variables agreed since.
  const captured = readFileSync(join(specification, SNAPSHOT))
  const recorded = withAgreedValues(JSON.parse(captured.toString("utf8")) as Snapshot, sha256Hex(captured), JSON.parse(readFileSync(join(specification, AGREED), "utf8")) as AgreedValues)
  const snapshot = `${JSON.stringify(withoutLibraryIdentity(recorded), null, 1)}\n`
  mkdirSync(dirname(join(out, SNAPSHOT)), { recursive: true })
  writeFileSync(join(out, SNAPSHOT), snapshot)
  // The Figma values agreed since the capture start empty, pinned to this capture.
  writeFileSync(join(out, AGREED), `${JSON.stringify({ agreedVersion: 1, snapshotSha256: sha256Hex(new TextEncoder().encode(snapshot)), values: [] }, null, 2)}\n`)
}

export function copyTemplate(template: string, out: string): void {
  cpSync(template, out, { recursive: true })
}
