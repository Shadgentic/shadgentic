// The files an approved proposal changes in a repository: the token sets, the governed stylesheet and
// the agreed Figma values. One writer for Studio's own pull request and for a developer's branch
// (`shadgentic propose`), so Studio can check that a branch holds exactly what it would have written.

import { applyProposal } from "./apply.ts"
import type { Layout } from "./config.ts"
import { writeGovernedCss, type CssResult } from "./css.ts"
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
  const applied = applyProposal(tokenSetsOf(spec.documents), proposal)
  if (!applied.ok) return { ok: false, reason: "conflict", problems: [...applied.stale, ...applied.conflicts], review }
  const out = writeGovernedCss(css, spec.codeBinding, spec.documents, review.applied!)
  if (out.surfaced.length) return { ok: false, reason: "styles", problems: out.surfaced, review }
  const types = new Map(tokenSetsOf(spec.documents).flatMap((f) => (JSON.parse(f.content).tokens as { id: string; type: string }[]).map((t) => [t.id, t.type])))
  // The recorded Figma state agrees with the contracts in the same commit; Figma itself catches up later (the plugin).
  const agreed = agreedAfter(spec.agreedValues, spec.captured, figmaUpdates(proposal, spec.figmaBinding, spec.baselineSnapshot.collections, types).updates)
  const files = [
    ...applied.files.map((f) => ({ path: `${layout.specification}/${f.path}`, content: f.content })),
    ...(out.edits.length ? [{ path: layout.stylesheet, content: out.css }] : []),
    { path: `${layout.specification}/${SPECIFICATION_FILES.agreedValues}`, content: `${JSON.stringify(agreed, null, 2)}\n` },
  ]
  return { ok: true, files, review, css: out }
}
