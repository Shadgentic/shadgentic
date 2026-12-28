// Build step: the components `shadgentic adopt` merges with, per shadcn/ui style. For every component
// the registry ships, the upstream shadcn/ui file it started from and the Shadgentic version, with the
// registry items' dependencies; plus the shared files components import (cn, use-mobile).
//   base-nova: upstream rebuilt by reversing the recorded upstream patch, checked against the lock.
//   radix-nova: upstream as recorded by packages/upstream/scripts/radix.ts, checked against its hashes.

import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import type { AdoptData } from "../src/adopt.ts"

const repo = fileURLToPath(new URL("../../..", import.meta.url))
const site = join(repo, "apps/website")
// The website's registry items (apps/website/src/lib/registry.ts), loaded at run time: the website is not a package this one depends on.
type RegistryItem = { name: string; type: string; files: { path: string }[]; dependencies: string[]; registryDependencies: string[] }
type Registry = { STYLES: readonly string[]; registryItems: (site: string, style: string) => RegistryItem[] }
const registry = async () => (await import(join(site, "src/lib/registry.ts"))) as Registry
const lock = JSON.parse(readFileSync(join(repo, "packages/specification/upstream.lock.json"), "utf8")) as {
  upstreams: { id: string; files: { local: { path: string }; install: { expectedSha256: string }; modification?: { patch?: { path: string } } }[] }[]
}
const RADIX = join(repo, "packages/specification/upstream/radix-nova")
const sha = (text: string) => createHash("sha256").update(text).digest("hex")

/** The base-nova upstream file a local component started from: the local file with its recorded patch reversed. */
function baseNovaUpstream(localPath: string): string | undefined {
  const entry = lock.upstreams.find((u) => u.id === "shadcn-ui")!.files.find((f) => f.local.path === localPath)
  if (!entry) return undefined
  const local = readFileSync(join(repo, localPath), "utf8")
  let text = local
  if (entry.modification?.patch) {
    const tmp = mkdtempSync(join(tmpdir(), "sg-adopt-"))
    mkdirSync(dirname(join(tmp, localPath)), { recursive: true })
    writeFileSync(join(tmp, localPath), local)
    execFileSync("git", ["apply", "-R", join(repo, entry.modification.patch.path)], { cwd: tmp })
    text = readFileSync(join(tmp, localPath), "utf8")
    rmSync(tmp, { recursive: true, force: true })
  }
  if (sha(text) !== entry.install.expectedSha256) throw new Error(`${localPath}: the rebuilt upstream file does not match the lock`)
  return text
}

/** The radix-nova upstream file, as recorded with its hash. */
function radixUpstream(name: string): string {
  const manifest = JSON.parse(readFileSync(join(RADIX, "radix-nova.json"), "utf8")) as { files: Record<string, string> }
  const text = readFileSync(join(RADIX, name), "utf8")
  if (sha(text) !== manifest.files[name]) throw new Error(`${name}: the recorded Radix file differs from its hash`)
  return text
}

export async function adoptData(): Promise<AdoptData> {
  const { STYLES, registryItems } = await registry()
  const data: AdoptData = { styles: {}, shared: {} }
  for (const style of STYLES) {
    const components: AdoptData["styles"][string] = {}
    for (const item of registryItems(site, style)) {
      const files = item.files.map((f) => ({ path: f.path.replace(/^src\//, ""), content: readFileSync(join(site, f.path), "utf8") }))
      if (item.type !== "registry:ui") {
        data.shared[item.name] = { files, dependencies: item.dependencies }
        continue
      }
      const file = item.files[0]!.path
      const upstream = style === "radix-nova" ? radixUpstream(basename(file)) : baseNovaUpstream(`apps/website/${file}`)
      components[item.name] = { upstream, shadgentic: files[0]!.content, dependencies: item.dependencies, registryDependencies: item.registryDependencies }
    }
    data.styles[style] = components
  }
  return data
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const data = await adoptData()
  writeFileSync(fileURLToPath(new URL("../adopt-data.json", import.meta.url)), `${JSON.stringify(data)}\n`)
  for (const [style, components] of Object.entries(data.styles))
    process.stdout.write(`Adopt data, ${style}: ${Object.keys(components).length} components, ${Object.values(components).filter((c) => c.upstream).length} with their upstream file\n`)
}
