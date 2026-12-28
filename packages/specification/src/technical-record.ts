// Format-independent technical record of the Button parity reports (Step 6b-0 golden migration,
// docs/specs/migration-6b-0.md). Report-format metadata is removed and every technical section is
// digested, so a report-format change can be shown to leave assignments, comparisons, coverage
// denominators, value and dependency classifications, discrepancies and correction outcomes
// unchanged. Intentional metadata changes are listed by name, never digested.

import { canonicalJson, sha256 } from "./evidence-cache.ts"

type Obj = Record<string, any>

/** Format metadata of each Figma report version: removed before digesting. */
const FIGMA_FORMAT_FIELDS: Record<number, { top: string[]; anatomy: string[] }> = {
  1: { top: ["reportVersion"], anatomy: [] },
  2: { top: ["reportVersion", "observationScope"], anatomy: ["resolution"] },
}
const CODE_FORMAT_FIELDS: Record<number, string[]> = { 1: ["reportVersion"] }

const section = (v: unknown) => `sha256:${sha256(canonicalJson(v ?? null))}`
const omit = (o: Obj, keys: readonly string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)))

export function figmaTechnical(report: Obj): Obj {
  const f = FIGMA_FORMAT_FIELDS[report.reportVersion]
  if (!f) throw new Error(`Unsupported Figma report version ${report.reportVersion}.`)
  return { ...omit(report, f.top), anatomy: omit(report.anatomy ?? {}, f.anatomy) }
}

export function codeTechnical(report: Obj): Obj {
  const f = CODE_FORMAT_FIELDS[report.reportVersion]
  if (!f) throw new Error(`Unsupported code report version ${report.reportVersion}.`)
  return omit(report, f)
}

/** Readable denominators plus one digest per technical section. */
export function technicalRecord(reports: { code: Obj; figma: Obj; corrections: Obj }) {
  const code = codeTechnical(reports.code)
  const figma = figmaTechnical(reports.figma)
  const digests = (o: Obj) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, section(o[k])]))
  return {
    counts: {
      code: { ...code.coverage, value: code.value, dependency: code.dependency, issues: code.issues?.length },
      figma: { ...figma.coverage, value: figma.value, dependency: figma.dependency, issues: figma.issues?.length, anatomyProblems: figma.anatomy?.problems?.length, proposals: reports.corrections.proposals?.length },
    },
    sections: { code: digests(code), figma: digests(figma), corrections: section({ applied: reports.corrections.applied, proposals: reports.corrections.proposals }) },
  }
}
