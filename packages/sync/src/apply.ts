// Applying a proposal to the canonical token sets (M2). Fail-closed: a token set that changed
// since the proposal's baseline makes the proposal stale, and a slot whose definition is not the
// one the change replaces is a conflict. Nothing is overwritten silently. A change with no `before`
// adds its token (addition.ts).

import { addToken, isNew } from "./addition.ts"
import type { Change, Proposal } from "./proposal.ts"
import { digestText } from "./proposal.ts"
import type { TokenSetFile } from "./figma.ts"

type Obj = Record<string, any>
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export type ApplyResult = { ok: true; files: TokenSetFile[] } | { ok: false; stale: string[]; conflicts: string[] }

export function slotKey(c: Pick<Change, "token" | "select">): string {
  return `${c.token}${c.select ? ` ${JSON.stringify(Object.fromEntries(Object.entries(c.select).sort()))}` : ""}`
}

export function applyProposal(tokenSets: readonly TokenSetFile[], proposal: Proposal): ApplyResult {
  const files = new Map(tokenSets.map((f) => [f.path, f]))
  const stale = Object.entries(proposal.baseline.tokenSets).flatMap(([path, digest]) => {
    const f = files.get(path)
    return !f ? [`${path} no longer exists`] : digestText(f.content) !== digest ? [`${path} changed since the proposal's baseline (${proposal.baseline.commit.slice(0, 7)})`] : []
  })
  const conflicts: string[] = []
  const docs = new Map<string, Obj>()
  const seen = new Set<string>()
  for (const c of proposal.changes) {
    if (!(c.tokenSet in proposal.baseline.tokenSets)) {
      conflicts.push(`${slotKey(c)}: ${c.tokenSet} has no baseline digest`)
      continue
    }
    if (seen.has(slotKey(c))) {
      conflicts.push(`${slotKey(c)}: changed twice`)
      continue
    }
    seen.add(slotKey(c))
    const f = files.get(c.tokenSet)
    if (!f) continue
    const doc = docs.get(c.tokenSet) ?? JSON.parse(f.content)
    docs.set(c.tokenSet, doc)
    if (isNew(c)) {
      const problem = addToken(doc, c)
      if (problem) conflicts.push(`${slotKey(c)}: ${problem}`)
      continue
    }
    const token = (doc.tokens as Obj[]).find((t) => t.id === c.token)
    if (!token) {
      conflicts.push(`${slotKey(c)}: no such token in ${c.tokenSet}`)
      continue
    }
    if (!c.select) {
      if (!token.value) conflicts.push(`${slotKey(c)}: the token is axed; the change names no selection`)
      else if (!same(token.value, c.before)) conflicts.push(`${slotKey(c)}: the definition is not the one the change replaces`)
      else token.value = c.after
      continue
    }
    const entry = (token.values as Obj[] | undefined)?.find((x) => same(Object.entries(x.select).sort(), Object.entries(c.select!).sort()))
    if (!entry) conflicts.push(`${slotKey(c)}: no such selection`)
    else if (!same(entry.value, c.before)) conflicts.push(`${slotKey(c)}: the definition is not the one the change replaces`)
    else entry.value = c.after
  }
  if (stale.length || conflicts.length) return { ok: false, stale, conflicts }
  return { ok: true, files: [...docs].map(([path, doc]) => ({ path, content: `${JSON.stringify(doc, null, 2)}\n` })).sort((a, b) => (a.path < b.path ? -1 : 1)) }
}
