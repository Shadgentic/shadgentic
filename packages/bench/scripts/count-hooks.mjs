// Bench-only module hook: counts calls of validation and parity entry points by adding a
// counter at the start of each function body as the source is loaded. Production code is
// unchanged; enabled only through NODE_OPTIONS by scripts/invocations.ts.
import { appendFileSync } from "node:fs"
import { registerHooks } from "node:module"

const NAMES = /((?:export )?function (runValidation|executeValidation|buildButtonParity|buildFigmaButtonParity)\([^)]*\)[^{]*\{)/g
const counts = {}
globalThis.__sgCount = (name) => (counts[name] = (counts[name] ?? 0) + 1)
registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context)
    if (!/\/(validation\/src\/pipeline|specification\/src\/(button-parity|figma-button))\.ts$/.test(url)) return result
    const source = String(result.source).replace(NAMES, '$1 globalThis.__sgCount?.("$2");')
    return { ...result, source }
  },
})
process.on("exit", () => {
  if (process.env.SG_COUNT_FILE && Object.keys(counts).length) appendFileSync(process.env.SG_COUNT_FILE, JSON.stringify({ argv: process.argv.slice(1).join(" "), counts }) + "\n")
})
