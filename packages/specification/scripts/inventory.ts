// Builds and checks the component inventory (offline; CI runs --check).
//   node scripts/inventory.ts --write   regenerate inventory/inventory.json
//   node scripts/inventory.ts --check   fail on classification errors or stale generated files

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { buildInventory } from "../src/inventory.ts"
import { parityProvider } from "../src/parity-evidence.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const dirJson = (d: string): Record<string, any>[] =>
  readdirSync(join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dirJson(`${d}/${e.name}`) : e.name.endsWith(".json") ? [json(`${d}/${e.name}`)] : []))

const parity = parityProvider(root)
const { inventory, errors } = buildInventory({
  upstream: json("inventory/upstream.json"),
  figmaPages: json("evidence/figma/inventory.pages.json"),
  classification: json("inventory/classification.json"),
  contracts: [...dirJson("contracts/components"), ...dirJson("contracts/patterns")],
  bindings: dirJson("bindings"),
  lock: json("upstream.lock.json"),
  tokenSets: dirJson("contracts/tokens"),
  parity: parity.supports,
})
const files = {
  [join(root, "inventory/inventory.json")]: JSON.stringify(inventory, null, 2) + "\n",
}
if (process.argv.includes("--write") && !errors.length) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
} else {
  for (const [path, text] of Object.entries(files)) {
    let current = ""
    try {
      current = readFileSync(path, "utf8")
    } catch {}
    if (current !== text) errors.push(`${path.slice(repo.length + 1)} is not generated from the inventory sources (run pnpm inventory:write)`)
  }
}
for (const e of errors) process.stderr.write(`${e}\n`)
const c = inventory.counts
process.stdout.write(
  errors.length
    ? `${errors.length} inventory error(s)\n`
    : `Inventory OK: ${c.canonical.components} components, ${c.canonical.providers} provider, ${c.canonical.patterns} patterns; Figma ${c.figma.mappedPages}/${c.figma.pages} pages mapped (${c.figma.unresolvedPages} unresolved); ${c.verified} verified upstream\n`,
)
process.exit(errors.length ? 1 : 0)
