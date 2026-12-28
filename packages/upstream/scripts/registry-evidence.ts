// Registry reproducibility evidence (network; never in CI). For every locked upstream file it
// compares content, not commit metadata:
//   - the source file at the pinned commit (raw.githubusercontent.com/<repo>/<commit>/<path>)
//     against the locked source sha256;
//   - the registry item served today at its locked URL against the locked content sha256, with
//     the cache headers that show whether that URL is versioned;
//   - whether a built registry item exists at the pinned commit (a commit-addressed install source).
//   node scripts/registry-evidence.ts > report.json

import { createHash } from "node:crypto"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { loadLock } from "../src/lock.ts"

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../../..")
const { lock } = loadLock(root, "packages/specification/upstream.lock.json")
if (!lock) throw new Error("upstream lock is invalid")
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex")

async function get(url: string) {
  const r = await fetch(url, { headers: { "User-Agent": "shadgentic-registry-evidence" } })
  const headers = Object.fromEntries(["cache-control", "etag", "last-modified", "age"].flatMap((h) => (r.headers.get(h) ? [[h, r.headers.get(h)!]] : [])))
  return { status: r.status, text: r.ok ? await r.text() : "", headers }
}

const upstreams = []
for (const u of lock.upstreams) {
  const repo = u.repository.replace("https://github.com/", "")
  const raw = (path: string) => `https://raw.githubusercontent.com/${repo}/${u.commit}/${path}`
  const files = []
  for (const f of u.files) {
    const source = await get(raw(f.source.path))
    const served = await get(f.registry.url)
    let servedContent: string | undefined
    try {
      servedContent = JSON.parse(served.text).files?.[0]?.content
    } catch {}
    files.push({
      local: f.local.path,
      source: { url: raw(f.source.path), status: source.status, matchesLock: source.status === 200 && sha256(source.text) === f.source.sha256 },
      served: {
        url: f.registry.url,
        status: served.status,
        matchesLock: servedContent !== undefined && sha256(servedContent) === f.registry.contentSha256,
        versionedUrl: f.registry.url.includes(u.commit),
        headers: served.headers,
      },
    })
  }
  // A built item for the first locked file at the pinned commit, under the conventional paths.
  const name = u.files[0]!.registry.url.split("/").pop()!
  const probes = [...(u.id === "shadcn-ui" ? [`apps/v4/public/r/styles/base-nova/${name}`] : []), "registry.json"]
  const commitItems = []
  for (const p of probes) commitItems.push({ url: raw(p), status: (await get(raw(p))).status })
  upstreams.push({ id: u.id, commit: u.commit, files, commitAddressedItems: commitItems })
}

const summary = upstreams.map((u) => ({
  id: u.id,
  files: u.files.length,
  sourceMatches: u.files.filter((f) => f.source.matchesLock).length,
  servedMatches: u.files.filter((f) => f.served.matchesLock).length,
  versionedServedUrls: u.files.filter((f) => f.served.versionedUrl).length,
  commitAddressedItems: u.commitAddressedItems,
}))
process.stdout.write(JSON.stringify({ ranAt: new Date().toISOString(), summary, upstreams }, null, 2) + "\n")
