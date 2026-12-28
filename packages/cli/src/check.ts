// `shadgentic check`: a company repository is consistent (M6). Two agreements, each reported in
// plain words, fail the check: the contracts validate; the governed stylesheet declares every mapped
// variable with its canonical value and exposes it to Tailwind in @theme inline. The recorded Figma
// state holding the contracts' values is a warning only: a team without Studio changes the contracts
// from code, and Studio brings Figma along later (Bring up to date in the plugin).
//
// `shadgentic check --fix`: hand edits to the stylesheet are written to the contracts first, the same
// edits `shadgentic propose` finds, so Figma can be brought up to date from the contracts later.

import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { connectedTokens, detectFigmaChanges, readConfig, readSpecification, redeclare, reviewProposal, tokenSetsOf, verifyCss, verifyTheme, writeGovernedCss } from "@shadgentic/sync"
import { runValidation } from "@shadgentic/validation"
import { changeFor, stylesheetChanges, tokenWords } from "./propose.ts"

export interface CheckResult {
  ok: boolean
  sections: { name: string; problems: string[] }[]
  /** Not a failure: Figma's recorded values that the contracts have moved past. */
  warnings: string[]
}

export function check(root: string): CheckResult {
  const config = readConfig(root)
  if (!config.ok) return { ok: false, sections: [{ name: "Configuration", problems: [config.error] }], warnings: [] }
  const specRoot = join(root, config.config.specification)
  let spec: ReturnType<typeof readSpecification>
  try {
    spec = readSpecification(specRoot)
  } catch (e) {
    return { ok: false, sections: [{ name: "Specification", problems: [`can't read ${config.config.specification}: ${(e as Error).message}`] }], warnings: [] }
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

  const figma = detectFigmaChanges({ snapshot: spec.baselineSnapshot, baseline: spec.baselineSnapshot, binding: spec.figmaBinding, tokenSets: tokenSetsOf(spec.documents), commit: "0".repeat(40), file: "recorded", connected: connectedTokens(spec.documents) })
  const behind = [...new Set(figma.changes.map((c) => tokenWords(c.token)))]
  const warnings = behind.length
    ? [`Figma is behind by ${behind.length} change${behind.length === 1 ? "" : "s"} (${behind.slice(0, 5).join(", ")}${behind.length > 5 ? ", …" : ""}). Connect Studio and use Bring up to date in the plugin to bring Figma along.`]
    : []

  const sections = [
    { name: "Contracts", problems: contracts },
    { name: "Stylesheet", problems: stylesheet },
  ]
  return { ok: sections.every((s) => !s.problems.length), sections, warnings }
}

export interface FixResult {
  /** What was written to the contracts, in plain words. */
  written: string[]
  /** Stylesheet edits left as they are, with why. */
  refused: string[]
  /** Why nothing was written. */
  errors: string[]
}

/**
 * Writes the stylesheet's hand edits to the contracts, then the stylesheet from them. Only the edited
 * tokens' declarations (and what follows them) are rewritten, so an edit it refuses stays in the file
 * for the team to fix. Nothing is written unless the changed contracts validate and the stylesheet
 * can follow every change.
 */
export function fix(root: string): FixResult {
  const config = readConfig(root)
  if (!config.ok) return { written: [], refused: [], errors: [config.error] }
  const found = stylesheetChanges(root)
  const refused = found.refused.map((r) => `${r.name}${r.dark ? " (dark)" : ""}: ${r.now}: ${r.reason}`)
  if (!found.proposals.length) return { written: [], refused, errors: [] }
  const intent = { title: "Stylesheet edits", why: "Made in the stylesheet and written to the contracts by shadgentic check --fix." }
  const p = changeFor(root, found.proposals.map((e) => ({ token: e.token, ...(e.alias ? { alias: e.alias } : { value: e.value }), dark: e.dark })), intent, "0".repeat(40), "shadgentic check --fix")
  if (!p.ok) return { written: [], refused, errors: p.errors }
  const specRoot = join(root, config.config.specification)
  const spec = readSpecification(specRoot)
  const r = reviewProposal(spec.documents, p.proposal)
  if (!r.ok || !r.applied || r.validation.length) return { written: [], refused, errors: [...r.stale, ...r.conflicts, ...r.validation] }
  const file = join(root, config.config.stylesheet)
  // The edited declarations go back to what the contracts generate, so the stylesheet rewrite starts in parity.
  const start = found.proposals.reduce((text, e) => redeclare(text, e.dark ? ".dark" : ":root", e.name, e.was), readFileSync(file, "utf8"))
  const css = writeGovernedCss(start, spec.codeBinding, spec.documents, r.applied)
  if (css.surfaced.length) return { written: [], refused, errors: css.surfaced }
  const before = new Map(spec.documents.map((d) => [d.path, d.content]))
  for (const d of r.applied) if (before.get(d.path) !== d.content) writeFileSync(join(specRoot, d.path), d.content)
  writeFileSync(file, css.css)
  const written = found.proposals.map((e) => `${tokenWords(e.token)}${e.dark ? " (dark)" : ""} ${e.alias ? `now follows ${tokenWords(e.alias).toLowerCase()}` : `is now ${e.value}`}`)
  return { written, refused, errors: [] }
}
