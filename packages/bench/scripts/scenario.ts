// Runs one benchmark scenario in this (fresh) process and prints one JSON line.
//   node scripts/scenario.ts <scenario> <warm runs>
//   node scripts/scenario.ts scale <kind> <count>
// Cold: the first execution in the process, after untimed setup. Warm: further executions in
// the same process. Peak RSS covers the whole process, setup included.

import { generateDocs } from "@shadgentic/docs"
import { runValidation } from "@shadgentic/validation"
import { scalingInputs, SCENARIOS } from "../src/scenarios.ts"

const [name, a, b] = process.argv.slice(2)
const now = () => performance.now()
const peak = () => process.resourceUsage().maxRSS * 1024

if (name === "scale") {
  const inputs = await scalingInputs(a as never, Number(b))
  let t = now()
  const run = runValidation(inputs)
  const validationMs = now() - t
  if (run.report.summary.errors) throw new Error(`synthetic inputs have ${run.report.summary.errors} validation errors`)
  t = now()
  const r = generateDocs(inputs, { audience: "internal" })
  const generateMs = now() - t
  if (!r.ok) throw new Error(r.errors.join("\n"))
  const tokens = r.dataset.tokens.length
  process.stdout.write(JSON.stringify({ validationMs, generateMs, documents: r.manifest.documents.length, tokens, components: r.dataset.components.length, outputBytes: Object.values(r.files).reduce((n, x) => n + Buffer.byteLength(x), 0), maxRssBytes: peak() }) + "\n")
} else {
  const scenario = SCENARIOS[name!]
  if (!scenario) throw new Error(`unknown scenario ${name}`)
  let t = now()
  const prepared = await scenario()
  const setupMs = now() - t
  t = now()
  await prepared.run()
  const coldMs = now() - t
  const warmMs: number[] = []
  for (let i = 0; i < Number(a ?? 0); i++) {
    t = now()
    await prepared.run()
    warmMs.push(now() - t)
  }
  process.stdout.write(JSON.stringify({ setupMs, coldMs, warmMs, ...(prepared.describe?.() ?? {}), maxRssBytes: peak() }) + "\n")
}
