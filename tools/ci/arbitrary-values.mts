// No arbitrary values (decided 2026-12-11): a Tailwind arbitrary value (`p-[13px]`, `ring-[3px]`,
// `rounded-[min(var(--radius-md),10px)]`) lives only in one class, outside the design system's
// scales. Our code must not add any. The components inherited from upstream shadcn keep the ones
// they ship with, listed per file in the baseline, which can only shrink.
//
//   node tools/ci/arbitrary-values.mts            fails on any file above its baseline count
//   node tools/ci/arbitrary-values.mts --update   lowers the baseline (never raises it)

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../..", import.meta.url))
const BASELINE = join(root, "tools/ci/arbitrary-values.baseline.json")
// Studio and the plugin aren't in the public mirror (tools/mirror): only the apps present are read.
const SOURCES = ["apps/website/src", "apps/studio/src", "apps/figma-plugin/src"].filter((s) => existsSync(join(root, s)))

/**
 * Arbitrary values in one source text: a utility followed by `-[value]`, not used as a variant
 * (`data-[side=left]:` and `aria-[current=page]:` select an element; they style nothing).
 */
export function arbitraryValues(text: string): string[] {
  const out: string[] = []
  for (const m of text.matchAll(/(?<=[\s"'`:{(])(-?[a-z][a-z0-9-]*)-\[([^\]\s"'`]+)\](?!:|\/[a-z])/g)) {
    if (/^(not-)?(group-|peer-)?(data|aria|has|supports|not|in|nth|nth-last)$/.test(m[1]!) || /(^|-)(data|aria|has)$/.test(m[1]!)) continue
    out.push(m[0])
  }
  return out
}

function files(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return files(path)
    return /\.(tsx|ts|css)$/.test(e.name) && !/\.d\.ts$/.test(e.name) ? [path] : []
  })
}

export function count(): Record<string, number> {
  const out: Record<string, number> = {}
  for (const f of SOURCES.flatMap(files).sort()) {
    const n = arbitraryValues(readFileSync(join(root, f), "utf8")).length
    if (n) out[relative(root, join(root, f))] = n
  }
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8")) as Record<string, number>
  const now = count()
  const over = Object.entries(now).filter(([f, n]) => n > (baseline[f] ?? 0))
  if (process.argv.includes("--update")) {
    if (over.length) throw new Error(`the baseline only shrinks; above it: ${over.map(([f]) => f).join(", ")}`)
    writeFileSync(BASELINE, `${JSON.stringify(now, null, 2)}\n`)
    process.stdout.write(`baseline: ${Object.values(now).reduce((a, b) => a + b, 0)} arbitrary values in ${Object.keys(now).length} files\n`)
  } else if (over.length) {
    for (const [f, n] of over) {
      const text = readFileSync(join(root, f), "utf8")
      process.stderr.write(`${f}: ${n} arbitrary values (baseline ${baseline[f] ?? 0}): ${arbitraryValues(text).join(" ")}\n`)
    }
    process.stderr.write("No arbitrary values: use a scale utility or a token, adding it to its scale first.\n")
    process.exit(1)
  } else {
    const below = Object.entries(baseline).filter(([f, n]) => (now[f] ?? 0) < n)
    process.stdout.write(`no new arbitrary values${below.length ? `; ${below.length} file(s) below the baseline: run with --update to lower it` : ""}\n`)
  }
}
