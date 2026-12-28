// The real specification inputs, read the way the documentation CLI reads them.

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { parityEvidence, type ParityEvidence } from "@shadgentic/specification/parity-evidence"
import type { InputDocument } from "@shadgentic/validation"

const spec = fileURLToPath(new URL("../../specification", import.meta.url))

export async function specificationInputs(withParity = false): Promise<{ inputs: InputDocument[]; parity: ParityEvidence[] }> {
  const read = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? read(join(dir, n)) : n.endsWith(".json") ? [join(dir, n)] : []))
  const inputs = ["contracts", "bindings"]
    .flatMap((d) => read(join(spec, d)))
    .sort()
    .map((p) => ({ path: relative(spec, p).split("\\").join("/"), content: readFileSync(p, "utf8") }))
  return { inputs, parity: withParity ? await parityEvidence(spec) : [] }
}
