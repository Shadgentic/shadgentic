// `shadgentic check`: a company repository is consistent (M6). Three agreements, each reported in
// plain words: the contracts validate; the governed stylesheet declares every mapped variable with
// its canonical value and exposes it to Tailwind in @theme inline; the recorded Figma state holds the
// contracts' values (the Figma record and the contracts agree, as Studio keeps them).

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { detectFigmaChanges, readConfig, readSpecification, tokenSetsOf, verifyCss, verifyTheme } from "@shadgentic/sync"
import { runValidation } from "@shadgentic/validation"

export interface CheckResult {
  ok: boolean
  sections: { name: string; problems: string[] }[]
}

export function check(root: string): CheckResult {
  const config = readConfig(root)
  if (!config.ok) return { ok: false, sections: [{ name: "Configuration", problems: [config.error] }] }
  const specRoot = join(root, config.config.specification)
  let spec: ReturnType<typeof readSpecification>
  try {
    spec = readSpecification(specRoot)
  } catch (e) {
    return { ok: false, sections: [{ name: "Specification", problems: [`can't read ${config.config.specification}: ${(e as Error).message}`] }] }
  }
  const run = runValidation([...spec.documents])
  const contracts = run.report.diagnostics.filter((d) => d.severity === "error").map((d) => `${d.path}: ${d.message}`)

  let css: string | undefined
  try {
    css = readFileSync(join(root, config.config.stylesheet), "utf8")
  } catch {
    css = undefined
  }
  const mapped = new Set(((spec.codeBinding.tokens ?? []) as { token: string }[]).map((m) => m.token))
  const stylesheet = css === undefined ? [`${config.config.stylesheet} is missing`] : [...verifyCss(css, spec.codeBinding, spec.documents, mapped), ...verifyTheme(css, spec.codeBinding, spec.documents)]

  const figma = detectFigmaChanges({ snapshot: spec.baselineSnapshot, baseline: spec.baselineSnapshot, binding: spec.figmaBinding, tokenSets: tokenSetsOf(spec.documents), commit: "0".repeat(40), file: "recorded" })
  const record = figma.changes.map((c) => `${c.figma ? `${c.figma.collection}/${c.figma.name} (${c.figma.mode})` : c.token}: the recorded Figma value differs from ${c.token}`)

  const sections = [
    { name: "Contracts", problems: contracts },
    { name: "Stylesheet", problems: stylesheet },
    { name: "Recorded Figma state", problems: record },
  ]
  return { ok: sections.every((s) => !s.problems.length), sections }
}
