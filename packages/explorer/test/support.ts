import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { generateDocs, type DocsDataset, type ParityInput } from "@shadgentic/docs"
import type { ExplorerInput } from "../src/index.ts"

const root = fileURLToPath(new URL("..", import.meta.url))

/** Public dataset from synthetic contracts (validation fixtures: not Shadgentic data). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function fixtureInput(edit: (name: string, doc: Record<string, any>) => void = () => {}): ExplorerInput {
  // Generated data is immutable; tests that edit the input after generation edit a copy.
  return structuredClone(fixtureDataset(edit))
}

/** The full public documentation dataset of the synthetic contracts, with optional parity evidence. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function fixtureDataset(edit: (name: string, doc: Record<string, any>) => void = () => {}, parity: ParityInput[] = []): DocsDataset {
  const dir = join(root, "../validation/test/fixtures/bases/bindings")
  const inputs = ["configuration", "tokens", "icon", "button", "binding-figma", "binding-figma-acme", "binding-code"].map((name) => {
    const doc = JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8"))
    if (name !== "binding-figma-acme") doc.status = "published"
    edit(name, doc)
    return { path: `${name}.json`, content: JSON.stringify(doc) }
  })
  const r = generateDocs(inputs, { parity })
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r.dataset
}

/** Internal dataset of the real specification (tests only; never shipped). */
export function specificationInput(): DocsDataset {
  const spec = join(root, "../specification")
  const read = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? read(join(d, n)) : n.endsWith(".json") ? [join(d, n)] : []))
  const inputs = ["contracts", "bindings"].flatMap((d) => read(join(spec, d))).map((p) => ({ path: relative(spec, p), content: readFileSync(p, "utf8") }))
  const r = generateDocs(inputs, { audience: "internal" })
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r.dataset
}
