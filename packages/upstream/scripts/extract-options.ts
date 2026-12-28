// shadcn/ui's configuration options as data, from a copy of upstream at the locked commit (offline;
// never in CI). Writes packages/specification/evidence/upstream/shadcn-options.json, which the token
// report compares with the Figma library's option modes.
//   node scripts/extract-options.ts <path to the shadcn-ui/ui copy>
//
// The three source files hold their options as literals, so their imports (types and helpers the
// literals don't use) are dropped and the rest is evaluated as TypeScript. Each file's sha256 is
// recorded: it can be checked against raw.githubusercontent.com at the locked commit.

import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { loadLock } from "../src/lock.ts"

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../../..")
const upstream = process.argv[2]
if (!upstream) throw new Error("usage: node scripts/extract-options.ts <path to the shadcn-ui/ui copy>")
const { lock } = loadLock(root, "packages/specification/upstream.lock.json")
const shadcn = lock?.upstreams.find((u) => u.id === "shadcn-ui")
if (!shadcn) throw new Error("upstream lock has no shadcn-ui entry")

const scratch = mkdtempSync(join(tmpdir(), "shadcn-options-"))
const sources: { path: string; sha256: string }[] = []
async function load(path: string) {
  const text = readFileSync(join(upstream!, path), "utf8")
  sources.push({ path, sha256: createHash("sha256").update(text).digest("hex") })
  const file = join(scratch, path.replaceAll("/", "_"))
  writeFileSync(file, text.replace(/^import [^\n]*\n/gm, "").replace(/^export type FontDefinition/m, "type FontDefinition"))
  return import(pathToFileURL(file).href)
}

const { THEMES } = await load("apps/v4/registry/themes.ts")
const { FONT_DEFINITIONS } = await load("apps/v4/lib/font-definitions.ts")
// config.ts imports more than it can run without; RADII is a literal, read on its own.
const config = readFileSync(join(upstream, "apps/v4/registry/config.ts"), "utf8")
sources.push({ path: "apps/v4/registry/config.ts", sha256: createHash("sha256").update(config).digest("hex") })
const radii = /export const RADII = (\[[\s\S]*?\]) as const/.exec(config)?.[1]
if (!radii) throw new Error("RADII not found in config.ts")
const RADII = Function(`return ${radii}`)() as { name: string; label: string; value: string }[]

const out = {
  source: { repository: shadcn.repository, commit: shadcn.commit, license: shadcn.license, files: sources },
  themes: (THEMES as { name: string; title: string; cssVars: { light: Record<string, string>; dark: Record<string, string> } }[]).map((t) => ({ name: t.name, title: t.title, light: t.cssVars.light, dark: t.cssVars.dark })),
  radii: RADII,
  fonts: (FONT_DEFINITIONS as { name: string; title: string; type: string; family: string; registryVariable: string }[]).map((f) => ({ name: f.name, title: f.title, type: f.type, family: f.family, variable: f.registryVariable })),
}
const target = join(root, "packages/specification/evidence/upstream/shadcn-options.json")
writeFileSync(target, JSON.stringify(out, null, 2) + "\n")
console.log(`${out.themes.length} themes, ${out.radii.length} radii, ${out.fonts.length} fonts -> ${target}`)
