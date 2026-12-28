// Upstream inventory snapshot (network; never in CI). Reads every UI source of the pinned shadcn
// Base UI registry and every AI Elements source at their pinned commits, by content, and writes
// packages/specification/inventory/upstream.json: exact paths, sha256, extracted API, composition,
// Base UI primitives, packages and the versions upstream declares for them.
//   node scripts/inventory-upstream.ts

import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { extractApi } from "../src/index.ts"
import { loadLock } from "../src/lock.ts"

const repo = join(fileURLToPath(new URL(".", import.meta.url)), "../../..")
const { lock } = loadLock(repo, "packages/specification/upstream.lock.json")
if (!lock) throw new Error("upstream lock is invalid")
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex")

async function text(url: string): Promise<string> {
  const r = await fetch(url, { headers: { "User-Agent": "shadgentic-inventory" } })
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return r.text()
}
async function tree(repoName: string, commit: string): Promise<string[]> {
  const r = await fetch(`https://api.github.com/repos/${repoName}/git/trees/${commit}?recursive=1`, { headers: { "User-Agent": "shadgentic-inventory", Accept: "application/vnd.github+json" } })
  const body = (await r.json()) as { truncated: boolean; tree: { path: string }[] }
  if (body.truncated) throw new Error(`${repoName} tree is truncated`)
  return body.tree.map((t) => t.path)
}
/** Module specifiers of import and re-export statements (not string contents). */
const imports = (source: string) => [...source.matchAll(/^\s*(?:import|export)\b[^;]*?\bfrom\s+"([^"]+)"/gm)].map((m) => m[1]!)
const packageName = (spec: string) => (spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]!)

const upstreams: Record<string, unknown> = {}
for (const u of lock.upstreams) {
  const repoName = u.repository.replace("https://github.com/", "")
  const raw = (p: string) => `https://raw.githubusercontent.com/${repoName}/${u.commit}/${p}`
  const paths = await tree(repoName, u.commit)
  const shadcn = u.id === "shadcn-ui"
  const base = shadcn ? "apps/v4/registry/bases/base" : "packages/elements/src"
  const sources = paths.filter((p) => (shadcn ? p.startsWith(`${base}/ui/`) && p.endsWith(".tsx") : new RegExp(`^${base}/[^/]+\\.tsx$`).test(p))).sort()
  const manifest = JSON.parse(await text(raw(shadcn ? "apps/v4/package.json" : "packages/elements/package.json"))) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; peerDependencies?: Record<string, string> }
  const declared = { ...manifest.peerDependencies, ...manifest.devDependencies, ...manifest.dependencies }
  // Registry metadata (shadcn only): registry dependencies and documented Base UI API links.
  const registry = new Map<string, { registryDependencies: string[]; baseUiApi: boolean }>()
  if (shadcn) {
    for (const block of (await text(raw(`${base}/ui/_registry.ts`))).split(/\n  \{\n/).slice(1)) {
      const name = /name: "([^"]+)"/.exec(block)?.[1]
      const deps = /registryDependencies: \[([^\]]*)\]/.exec(block)
      if (name) registry.set(name, { registryDependencies: deps ? [...deps[1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]!) : [], baseUiApi: /base-ui\.com/.test(block) })
    }
  }
  const items = []
  for (const path of sources) {
    const source = await text(raw(path))
    const name = path.split("/").pop()!.replace(/\.tsx$/, "")
    const api = extractApi(path, source)
    const specs = imports(source)
    const packages = [...new Set(specs.filter((s) => !s.startsWith(".") && !s.startsWith("@/") && !s.startsWith("@repo/") && s !== "react").map(packageName))].sort()
    items.push({
      name,
      path,
      sha256: sha256(source),
      lines: source.split("\n").length,
      exports: api.exports,
      stylingApis: api.stylingApis.map((s) => ({ name: s.name, variants: s.variants, defaultVariants: s.defaultVariants })),
      baseUi: [...new Set(specs.filter((s) => s.startsWith("@base-ui/react")).map((s) => s.replace(/^@base-ui\/react\/?/, "") || "(root)"))].sort(),
      composes: [...new Set(specs.filter((s) => /\/components\/ui\/|\/bases\/base\/ui\//.test(s)).map((s) => s.split("/").pop()!))].sort(),
      composesSiblings: [...new Set(specs.filter((s) => s.startsWith("./")).map((s) => s.slice(2)))].sort(),
      packages: packages.map((p) => ({ name: p, declared: declared[p] ?? null })),
      ...(shadcn ? { registryDependencies: registry.get(name)?.registryDependencies ?? [], baseUiApi: registry.get(name)?.baseUiApi ?? false } : {}),
    })
  }
  // Supporting code and non-component material, by path (counts for examples and blocks).
  const under = (dir: string) => paths.filter((p) => p.startsWith(`${base}/${dir}/`) && /\.tsx?$/.test(p) && !p.endsWith("_registry.ts"))
  const supporting = shadcn
    ? { hooks: under("hooks").map((p) => p.split("/").pop()!), lib: under("lib").map((p) => p.split("/").pop()!), examples: under("examples").length, blocks: under("blocks").length }
    : { tests: paths.filter((p) => p.startsWith("packages/elements/__tests__/") && p.endsWith(".tsx")).length }
  upstreams[u.id] = { repository: u.repository, commit: u.commit, license: u.license, base, supporting, items }
}
const out = join(repo, "packages/specification/inventory/upstream.json")
mkdirSync(join(out, ".."), { recursive: true })
writeFileSync(out, JSON.stringify({ inventoryUpstreamVersion: 1, upstreams }, null, 2) + "\n")
process.stdout.write(`wrote ${out}\n`)
