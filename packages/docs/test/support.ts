import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import type { InputDocument } from "@shadgentic/validation"

export const root = fileURLToPath(new URL("..", import.meta.url))
const FIXTURES = join(root, "../validation/test/fixtures/bases/bindings")

/** Synthetic documents (validation fixtures: not Shadgentic data), each patched by `edit`. */
export function fixture(edit: (name: string, doc: Record<string, any>) => void = () => {}): InputDocument[] {
  return ["configuration", "tokens", "icon", "button", "binding-figma", "binding-figma-acme", "binding-code"].map((name) => {
    const doc = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), "utf8"))
    edit(name, doc)
    return { path: `${name}.json`, content: JSON.stringify(doc, null, 2) }
  })
}

/** Every Shadgentic-owned fixture document marked published. */
export const publishAll = (except: string[] = []) => (name: string, doc: Record<string, any>): void => {
  if (!except.includes(name) && name !== "binding-figma-acme") doc.status = "published"
}

/** The real specification (contracts and bindings). */
export function specification(): InputDocument[] {
  const spec = join(root, "../specification")
  const read = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? read(join(dir, n)) : n.endsWith(".json") ? [join(dir, n)] : []))
  return ["contracts", "bindings"].flatMap((d) => read(join(spec, d))).sort().map((p) => ({ path: relative(spec, p), content: readFileSync(p, "utf8") }))
}
