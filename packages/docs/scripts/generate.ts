// CLI wrapper: reads the specification, enforces the audience, writes or verifies outputs.
//   node scripts/generate.ts                     public dataset (default) -> generated/public/
//   node scripts/generate.ts --audience internal internal dataset (local development only) -> generated/internal/
//   node scripts/generate.ts --check [--audience …]  verify written outputs are fresh, for that audience
//   --no-cache (or SHADGENTIC_NO_CACHE=1)        bypass the evidence cache entirely
// The CI/VERCEL refusal of internal output is defense in depth, not the authorization boundary:
// authorization is decided by the documents themselves (status and license, over the closure).

import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { generateDocs, scanOutput, verifyOutput, type Audience } from "../src/index.ts"
import { root, specificationInputs } from "./inputs.ts"

const args = process.argv.slice(2)
const flag = (n: string) => args.includes(n)
const value = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const audience = (value("--audience") ?? "public") as Audience
if (audience !== "public" && audience !== "internal") {
  process.stderr.write(`Unknown audience "${audience}".\n`)
  process.exit(2)
}
if (audience === "internal" && (process.env.CI || process.env.VERCEL)) {
  process.stderr.write("Refusing internal documentation output in CI or on Vercel.\n")
  process.exit(2)
}

const { inputs, parity, typography } = await specificationInputs(audience)
const result = generateDocs(inputs, { audience, parity, typography })
if (!result.ok) {
  for (const e of result.errors) process.stderr.write(`${e}\n`)
  process.exit(1)
}

// Each audience has its own directory; nothing else is ever written there.
const out = join(root, "generated", audience)
const readOutput = () => {
  const files: Record<string, string> = {}
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n)
      if (statSync(p).isDirectory()) walk(p)
      else files[relative(out, p).split("\\").join("/")] = readFileSync(p, "utf8")
    }
  }
  try {
    walk(out)
  } catch {}
  return files
}
if (!flag("--check")) {
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  for (const [name, text] of Object.entries(result.files)) {
    mkdirSync(dirname(join(out, name)), { recursive: true })
    writeFileSync(join(out, name), text)
  }
}
// Always verify what is on disk: audience, freshness and a final leak scan of the written files.
const written = readOutput()
const errors = verifyOutput(written, result, audience)
for (const [name, text] of Object.entries(written)) errors.push(...scanOutput(name, text, result.sensitive))
for (const e of errors) process.stderr.write(`${e}\n`)
const d = result.dataset
process.stdout.write(
  `${errors.length ? "FAILED" : "OK"} ${audience}: ${result.manifest.documents.length} documents, ${d.tokens.length} tokens, ${d.components.length} components, ${d.bindings.length} bindings, ${d.mappings.length} mapping indexes, ${d.parity.length} parity summaries, ${result.artifacts.artifacts.length} artifacts; ${result.manifest.datasetDigest}\n`,
)
process.exit(errors.length ? 1 : 0)
