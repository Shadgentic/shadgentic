// The files an approved proposal changes in a repository: the token sets, the governed stylesheet and
// the agreed Figma values. One writer for Studio's own pull request and for a developer's branch
// (`shadgentic propose`), so Studio can check that a branch holds exactly what it would have written.

import { withAgreedValues } from "@shadgentic/tokens"
import { newVariables } from "./addition.ts"
import type { Layout } from "./config.ts"
import { stylesheetAfter, type CssResult } from "./css.ts"
import { agreedAfter, figmaUpdates } from "./figma.ts"
import type { Proposal } from "./proposal.ts"
import { reviewProposal, type Review } from "./review.ts"
import { SPECIFICATION_FILES, tokenSetsOf, type Specification } from "./specification.ts"

export type ChangeFiles =
  | { ok: true; files: { path: string; content: string }[]; review: Review; css: CssResult }
  /** stale: the tokens moved since the proposal was made; conflict: it no longer applies; invalid: it breaks the rules; styles: the stylesheet can't follow it. */
  | { ok: false; reason: "stale" | "conflict" | "invalid" | "styles"; problems: string[]; review: Review }

/** What approving `proposal` writes, from the specification and stylesheet it is reviewed on. */
export function changeFiles(spec: Specification, css: string, layout: Layout, proposal: Proposal): ChangeFiles {
  const review = reviewProposal(spec.documents, proposal)
  if (review.stale.length || review.conflicts.length) return { ok: false, reason: "stale", problems: [...review.stale, ...review.conflicts], review }
  if (!review.ok) return { ok: false, reason: "invalid", problems: review.validation, review }
  const after = review.applied!
  const doc = (path: string) => JSON.parse(after.find((d) => d.path === path)!.content)
  // A new token brings its CSS variable and Figma variable in the bindings.
  const [codeBinding, figmaBinding] = [doc(SPECIFICATION_FILES.codeBinding), doc(SPECIFICATION_FILES.figmaBinding)]
  const out = stylesheetAfter(css, spec.codeBinding, spec.documents, after, codeBinding)
  if (out.surfaced.length) return { ok: false, reason: "styles", problems: out.surfaced, review }
  const types = new Map(tokenSetsOf(after).flatMap((f) => (JSON.parse(f.content).tokens as { id: string; type: string }[]).map((t) => [t.id, t.type])))
  // The recorded Figma state agrees with the contracts in the same commit; Figma itself catches up later (the plugin).
  const created = { variables: newVariables(proposal.changes, figmaBinding, spec.baselineSnapshot.variables), evidence: proposal.id.slice("sha256:".length) }
  const agreed = agreedAfter(spec.agreedValues, spec.captured, figmaUpdates(proposal, figmaBinding, spec.baselineSnapshot.collections, types).updates, created)
  // Fail closed: a recorded state that doesn't hold would break every request of this design system.
  try {
    withAgreedValues(spec.captured.snapshot, spec.captured.sha256, agreed)
  } catch (e) {
    return { ok: false, reason: "conflict", problems: [`the Figma state can't record this change: ${(e as Error).message}`], review }
  }
  const before = new Map(spec.documents.map((d) => [d.path, d.content]))
  const files = [
    ...after.filter((d) => before.get(d.path) !== d.content).map((d) => ({ path: `${layout.specification}/${d.path}`, content: d.content })),
    ...(out.edits.length ? [{ path: layout.stylesheet, content: out.css }] : []),
    { path: `${layout.specification}/${SPECIFICATION_FILES.agreedValues}`, content: `${JSON.stringify(agreed, null, 2)}\n` },
  ]
  return { ok: true, files, review, css: out }
}
