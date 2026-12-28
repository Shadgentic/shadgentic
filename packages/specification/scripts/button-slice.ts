// End-to-end Button slice for one state: canonical contract binding and resolved token value,
// the Figma variant's variables and values, and the code's CSS and values, with parity statuses.
// Static evidence only; not runtime, rendering or accessibility conformance.
//   node scripts/button-slice.ts [--variant default] [--size default] [--state enabled]
//        [--mode light|dark] [--dir ltr|rtl] [--icon-start] [--icon-end] [--json]
// --state takes a Figma state option: enabled, hover, focus, active, disabled, invalid.

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { componentConditions } from "@shadgentic/validation"
import { serializeResolved } from "@shadgentic/tokens"
import { loadSnapshot } from "../src/bootstrap.ts"
import { buttonCascadeTranslation, compareCodeProperty } from "../src/button-parity.ts"
import { loadButtonCode } from "../src/code/button-code.ts"
import { buttonFigmaAdapter, buttonFigmaParityRun, createFigmaEvaluator } from "../src/figma-button.ts"
import { compileBindings, referenceWinner } from "../src/parity/code-parity.ts"
import { enumerationScope } from "../src/parity/enumeration.ts"

const args = process.argv.slice(2)
const opt = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] && !args[i + 1]!.startsWith("--") ? args[i + 1]! : fallback
}
const flag = (name: string) => args.includes(`--${name}`)
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const inputs = {
  configuration: json("contracts/configurations/shadgentic.json"),
  tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
  button: json("contracts/components/button.json"),
  figmaBinding: json("bindings/figma/shadgentic-library.json"),
  variables: loadSnapshot(root).snapshot,
  component: json("evidence/figma/components/button.snapshot.json"),
}
const codeBinding = json("bindings/code/website.json")
const want = { variant: opt("variant", "default"), size: opt("size", "default"), state: opt("state", "enabled"), dir: opt("dir", "ltr") }
const mode = opt("mode", "light") as "light" | "dark"
const states = (inputs.component.componentSet.properties.state?.variantOptions ?? []) as string[]
if (!states.includes(want.state)) throw new Error(`Unknown state "${want.state}"; use ${states.join(", ")}`)
const iconOnly = want.size.startsWith("icon")
const iconStart = !iconOnly && flag("icon-start")
const iconEnd = !iconOnly && flag("icon-end")
// The Figma observation of this variant, mode and slot combination (shared observation model).
const run = buttonFigmaParityRun(inputs)
const observation = run.observations.find(
  (o) =>
    Object.entries(want).every(([k, x]) => o.variant.props[k] === x) &&
    o.assignment.contexts.get("sg.config.axis.color-mode") === `sg.config.color-mode.${mode}` &&
    (o.assignment.parts.get("part.icon-start") ?? false) === iconStart &&
    (o.assignment.parts.get("part.icon-end") ?? false) === iconEnd,
)
if (!observation) throw new Error(`No Figma observation ${JSON.stringify({ ...want, mode, iconStart, iconEnd })}`)
const a = observation.assignment
const conditions = componentConditions(inputs.button, inputs.configuration)
const compiled = compileBindings(inputs.button, conditions)

const figma = createFigmaEvaluator(inputs)
const code = await loadButtonCode(repo)
const toState = buttonCascadeTranslation(inputs.button, codeBinding, enumerationScope(inputs.button, inputs.configuration, codeBinding))
const codeProps = code.properties(want.variant, want.size, toState(a))
const fontSize = codeProps.get("part.root|font-size")?.value
const ctx = { resolvers: figma.resolvers, closure: figma.closure, tokenOfCss: new Map<string, string>((codeBinding.tokens as Record<string, any>[]).map((m) => [m.transform.params.name, m.token])) }
const parts: [string, string][] = [
  ...[...new Set((inputs.button.tokenBindings as Record<string, any>[]).filter((b) => b.part === "part.root").map((b) => b.property as string))].sort().map((p) => ["part.root", p] as [string, string]),
  ...(iconOnly ? [["part.icon", "icon-size"] as [string, string]] : []),
  ...(iconStart ? [["part.icon-start", "icon-size"] as [string, string]] : []),
  ...(iconEnd ? [["part.icon-end", "icon-size"] as [string, string]] : []),
]
const rows = parts.map(([part, property]) => {
  const winner = referenceWinner(compiled, conditions, a, part, property)
  const resolved = winner?.token ? figma.resolvers[mode](winner.token) : undefined
  const canonical = winner?.keyword ?? (resolved?.status === "resolved" ? serializeResolved(resolved.value) : resolved ? "unresolved" : null)
  const f = figma.compare(winner, buttonFigmaAdapter.observe(observation, part, property), mode, property)
  const c = compareCodeProperty(ctx, winner, codeProps.get(`${part}|${property}`), mode, property, fontSize?.kind === "length" ? fontSize.px : undefined)
  return {
    part,
    property,
    contract: winner ? { binding: winner.id, priority: winner.priority, ref: winner.token ?? `keyword:${winner.keyword}`, canonical } : null,
    figma: f ?? null,
    code: c ? { value: c.value, dependency: c.dependency, ...c.detail } : null,
  }
})
const slice = { assignment: { ...want, mode, iconStart, iconEnd, canonicalStates: [...a.states].map((s) => s.slice("state.".length)).sort() }, scope: "Static evidence only", rows }
if (flag("json")) process.stdout.write(JSON.stringify(slice, null, 2) + "\n")
else {
  process.stdout.write(`Button ${want.variant}/${want.size}/${want.state}/${mode}/${want.dir}${iconStart ? " +icon-start" : ""}${iconEnd ? " +icon-end" : ""} (canonical states: ${slice.assignment.canonicalStates.join(", ") || "rest"})\n`)
  for (const r of rows) {
    const canonical = typeof r.contract?.canonical === "object" && r.contract?.canonical ? JSON.stringify(r.contract.canonical) : String(r.contract?.canonical ?? "-")
    process.stdout.write(
      `${r.part.slice(5)}.${r.property}\n  contract ${r.contract?.ref ?? "-"} = ${canonical}\n  figma    ${r.figma ? `${r.figma.value}${r.figma.dependency ? ` / ${r.figma.dependency}` : ""} (${typeof r.figma.figma === "string" ? r.figma.figma : JSON.stringify(r.figma.figma ?? "")})` : "-"}\n  code     ${r.code ? `${r.code.value}${r.code.dependency ? ` / ${r.code.dependency}` : ""} (refs ${((r.code as Record<string, any>).code as { refs?: string[] } | undefined)?.refs?.join(", ") || "none"})` : "-"}\n`,
    )
  }
}
