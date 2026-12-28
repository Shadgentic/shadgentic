// Summarizes a V8 CPU profile (node --cpu-prof) by self time per source file and per function
// (OI-018). Measurement only.
//   node scripts/profile-summary.ts <file.cpuprofile> [--top N]
import { readFileSync } from "node:fs"

const [file] = process.argv.slice(2)
const top = Number(process.argv.includes("--top") ? process.argv[process.argv.indexOf("--top") + 1] : "25")
const profile = JSON.parse(readFileSync(file!, "utf8")) as { nodes: { id: number; callFrame: { functionName: string; url: string; lineNumber: number } }[]; samples: number[]; timeDeltas: number[] }
const byId = new Map(profile.nodes.map((n) => [n.id, n]))
const self = new Map<number, number>()
profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas[i] ?? 0)))
const totalUs = [...self.values()].reduce((a, b) => a + b, 0)
const short = (url: string) => (url ? url.replace(/^file:\/\/.*?\/(packages|apps|node_modules)\//, "$1/").replace(/node_modules\/\.pnpm\/[^/]+\/node_modules\//, "") : "(native)")
const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v)
const files = new Map<string, number>()
const fns = new Map<string, number>()
for (const [id, us] of self) {
  const f = byId.get(id)!.callFrame
  add(files, short(f.url), us)
  add(fns, `${f.functionName || "(anonymous)"} ${short(f.url)}:${f.lineNumber + 1}`, us)
}
const fmt = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, us]) => ({ ms: Math.round(us / 1000), percent: Math.round((us / totalUs) * 1000) / 10, site: k }))
process.stdout.write(JSON.stringify({ file, totalMs: Math.round(totalUs / 1000), byFile: fmt(files), byFunction: fmt(fns) }, null, 2) + "\n")
