// Bootstrap reproducibility. The recorded digest covers the importer's output for the
// committed snapshot, not the current contracts: contracts may evolve after bootstrap
// without failing this check (ADR S3-15).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { digest, sha256Hex, type JsonValue } from "@shadgentic/contracts"
import { importSnapshot, IMPORTER_VERSION } from "./import.ts"
import { withAgreedValues, type AgreedValues, type Snapshot } from "@shadgentic/tokens"

export const SNAPSHOT = "evidence/figma/variables.snapshot.json"
export const BOOTSTRAP_RECORD = "evidence/figma/bootstrap.json"
export const AGREED_VALUES = "evidence/figma/agreed-values.json"

export function loadSnapshot(root: string): { snapshot: Snapshot; sha256: string } {
  const bytes = readFileSync(join(root, SNAPSHOT))
  return { snapshot: JSON.parse(bytes.toString("utf8")) as Snapshot, sha256: sha256Hex(bytes) }
}

/** The recorded Figma state: the captured snapshot with the values agreed through Studio since. */
export function loadFigmaState(root: string): Snapshot {
  const { snapshot, sha256 } = loadSnapshot(root)
  return withAgreedValues(snapshot, sha256, JSON.parse(readFileSync(join(root, AGREED_VALUES), "utf8")) as AgreedValues)
}

export function bootstrapOutputs(snapshot: Snapshot, snapshotSha256: string) {
  const result = importSnapshot(snapshot, snapshotSha256)
  const files = new Map<string, unknown>([
    ["contracts/configurations/shadgentic.json", result.configuration],
    ...result.tokenSets.map((s) => [`contracts/tokens/${(s.id as string).slice("sg.tokenset.".length)}.json`, s] as [string, unknown]),
    ["bindings/figma/shadgentic-library.json", result.figmaBinding],
  ])
  const outputs = Object.fromEntries([...files].sort(([a], [b]) => (a < b ? -1 : 1)))
  const record = {
    importerVersion: IMPORTER_VERSION,
    snapshotSha256,
    outputDigest: digest(outputs as JsonValue),
    notes: result.notes,
    files: Object.keys(outputs),
  }
  return { files, record }
}
