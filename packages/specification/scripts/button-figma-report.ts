// Generates the Figma Button parity report, Step 0 discrepancy findings, proposed Figma
// corrections and token-to-Button impact into reports/ (not committed). Never writes to Figma.
//   node scripts/button-figma-report.ts
// Exit code 1 when the snapshot anatomy is inconsistent (incomplete evidence).

import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { consumersFrom, impactOf, type Color } from "@shadgentic/tokens"
import { buildFigmaButtonParity, createFigmaEvaluator, variableToken } from "../src/figma-button.ts"
import { buttonFindings } from "../src/figma-findings.ts"
import { FIGMA_PARITY_CATEGORIES, FIGMA_PARITY_SCOPE, FIGMA_REPORT_VERSION, loadButtonInputs } from "../src/parity-evidence.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const inputs = loadButtonInputs(root)
const codeBinding = inputs.codeBinding
const parity = buildFigmaButtonParity(inputs)
const { resolvers, closure } = createFigmaEvaluator(inputs)
const { findings, proposals } = buttonFindings(inputs.component, inputs.variables, inputs.button, parity.issues, (token, mode) => {
  const r = resolvers[mode](token)
  return r.status === "resolved" && r.value.type === "color" ? (r.value.color as Color) : undefined
})

// Token-to-component impact: contract bindings, Figma variants (through their bound variables)
// and code properties.
const { model } = await import("../src/button-parity.ts").then((m) => m.canonicalResolution(inputs.configuration, inputs.tokenSets))
const consumers = consumersFrom([inputs.button], [inputs.figmaBinding, codeBinding])
const variantTokens = (inputs.component.variants as Record<string, any>[]).map((v) => {
  const refs = new Set<string>()
  const walk = (n: unknown) => {
    if (typeof n === "string" && /^[A-Z][A-Za-z ]+\/./.test(n)) refs.add(variableToken(n))
    else if (Array.isArray(n)) n.forEach(walk)
    else if (n && typeof n === "object") Object.entries(n).forEach(([k, x]) => k !== "private" && walk(x))
  }
  walk(v.root)
  walk(v.children)
  return { props: v.props, tokens: refs }
})
const impact = ["sg.token.semantic.primary", "sg.token.base.color.red.600", "sg.token.radius.lg", "sg.token.base.spacing.2", "sg.token.semantic.alpha.input.30"]
  .filter((id) => model.tokens.has(id))
  .map((id) => {
    const i = impactOf(model, id, consumers)
    const touched = new Set([id, ...i.tokens])
    const variants = variantTokens.filter((v) => [...v.tokens].some((t) => touched.has(t) || [...closure("light", t)].some((x) => x === id)))
    return {
      token: id,
      dependentTokens: i.tokens.length,
      buttonBindings: i.componentBindings.map((b) => b.binding).sort(),
      figmaButtonVariants: variants.length,
      cssProperties: i.platformMappings.filter((p) => p.binding === codeBinding.id).map((p) => p.token),
    }
  })

const report = {
  reportVersion: FIGMA_REPORT_VERSION,
  scope: FIGMA_PARITY_SCOPE,
  categories: FIGMA_PARITY_CATEGORIES,
  snapshot: { capturedAt: inputs.component.capturedAt, ...inputs.component.completeness },
  ...parity,
  findings,
  proposals,
  impact,
}
mkdirSync(join(root, "reports"), { recursive: true })
writeFileSync(join(root, "reports/button-figma-parity.json"), JSON.stringify(report, null, 2) + "\n")
writeFileSync(join(root, "reports/figma-corrections.json"), JSON.stringify({ applied: false, proposals }, null, 2) + "\n")
const line = (s: string) => process.stdout.write(s + "\n")
line(`Figma Button parity: ${parity.coverage.variants} variants, ${parity.coverage.comparisons} comparisons; anatomy problems: ${parity.anatomy.problems.length}`)
line(`  value: ${Object.entries(parity.value).map(([k, v]) => `${k} ${v}`).join(", ")}`)
line(`  dependency: ${Object.entries(parity.dependency).map(([k, v]) => `${k} ${v}`).join(", ")}`)
line(`  findings: ${findings.map((f) => `${f.id} ${f.status}`).join("; ")}`)
line(`  proposed corrections: ${proposals.length} (not applied)`)
process.exit(parity.anatomy.problems.length ? 1 : 0)
