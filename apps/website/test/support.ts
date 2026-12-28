import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { generateDocs, type Audience, type ParityInput } from "@shadgentic/docs"

export const site = fileURLToPath(new URL("..", import.meta.url))
export const FIXTURES = join(site, "../../packages/validation/test/fixtures/bases/bindings")

/** Synthetic contracts (validation fixtures: not Shadgentic data). */
// Fixture documents are arbitrary contract JSON edited in place by tests.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function fixture(published: boolean, edit: (name: string, doc: Record<string, any>) => void = () => {}) {
  return ["configuration", "tokens", "icon", "button", "binding-figma", "binding-figma-acme", "binding-code"].map((name) => {
    const doc = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), "utf8"))
    if (published && name !== "binding-figma-acme") doc.status = "published"
    edit(name, doc)
    return { path: `${name}.json`, content: JSON.stringify(doc) }
  })
}

export function generated(inputs: ReturnType<typeof fixture>, audience: Audience, parity: ParityInput[] = []) {
  const r = generateDocs(inputs, { audience, parity })
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r
}

export function writeOutput(dir: string, files: Record<string, string>) {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    writeFileSync(join(dir, name), text)
  }
}
