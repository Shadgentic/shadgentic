// Reads the specification inputs the sync operations need from a specification root
// (packages/specification). File system only; the operations themselves stay pure.

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { sha256Hex } from "@shadgentic/contracts"
import { withAgreedValues, type AgreedValues, type Snapshot } from "@shadgentic/tokens"
import type { InputDocument } from "@shadgentic/validation"

type Obj = Record<string, any>

export const SPECIFICATION_FILES = {
  figmaBinding: "bindings/figma/shadgentic-library.json",
  codeBinding: "bindings/code/website.json",
  capturedSnapshot: "evidence/figma/variables.snapshot.json",
  agreedValues: "evidence/figma/agreed-values.json",
} as const

export interface Specification {
  root: string
  /** Every contract and binding document, paths relative to the root. */
  documents: InputDocument[]
  figmaBinding: Obj
  codeBinding: Obj
  /** The recorded Figma state: the captured snapshot with the values agreed through Studio since. */
  baselineSnapshot: Snapshot
  captured: { snapshot: Snapshot; sha256: string }
  agreedValues: AgreedValues
}

export function readSpecification(root: string): Specification {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : n.endsWith(".json") ? [join(dir, n)] : []))
  const documents = ["contracts", "bindings"]
    .flatMap((d) => walk(join(root, d)))
    .sort()
    .map((p) => ({ path: relative(root, p).split("\\").join("/"), content: readFileSync(p, "utf8") }))
  const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
  const bytes = readFileSync(join(root, SPECIFICATION_FILES.capturedSnapshot))
  const captured = { snapshot: JSON.parse(bytes.toString("utf8")) as Snapshot, sha256: sha256Hex(bytes) }
  const agreedValues = json(SPECIFICATION_FILES.agreedValues) as AgreedValues
  return {
    root,
    documents,
    figmaBinding: json(SPECIFICATION_FILES.figmaBinding),
    codeBinding: json(SPECIFICATION_FILES.codeBinding),
    baselineSnapshot: withAgreedValues(captured.snapshot, captured.sha256, agreedValues),
    captured,
    agreedValues,
  }
}

export const tokenSetsOf = (docs: readonly InputDocument[]) => docs.filter((d) => d.path.startsWith("contracts/tokens/"))
