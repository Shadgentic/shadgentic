// Builds the Shadgentic registry, per style: writes registry-<style>.json from the components
// (src/lib/registry.ts) and runs `shadcn build` into public/r/<style>. Both outputs are generated and
// untracked, so the deployed website does not serve them; `next dev` serves them locally at
// http://localhost:3000/r/<style>/<name>.json.
//   node scripts/registry.ts

import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { registryJson, STYLES } from "../src/lib/registry.ts"

const site = fileURLToPath(new URL("..", import.meta.url))
for (const style of STYLES) {
  const registry = registryJson(site, style)
  writeFileSync(join(site, `registry-${style}.json`), `${JSON.stringify(registry, null, 2)}\n`)
  execFileSync("pnpm", ["exec", "shadcn", "build", `registry-${style}.json`, "-o", `public/r/${style}`], { cwd: site, stdio: "inherit" })
  process.stdout.write(`built ${registry.items.length} ${style} registry items into public/r/${style}\n`)
}
