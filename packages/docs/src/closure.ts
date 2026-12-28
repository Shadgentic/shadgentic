// Publication authorization over the complete dependency closure. A published document must not
// expose unauthorized documents through references, resolved values or mappings.

import type { LoadedDocument } from "@shadgentic/validation"

type Obj = Record<string, unknown>

/** Every Shadgentic id each document defines, mapped to the defining document's path. */
export function definitions(documents: readonly LoadedDocument[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const d of documents) {
    const data = d.data as unknown as Obj
    out.set(data.id as string, d.path)
    if (d.kind === "token-set") for (const t of d.data.tokens) out.set(t.id, d.path)
    if (d.kind === "configuration") {
      for (const a of d.data.axes) {
        out.set(a.id, d.path)
        for (const v of a.values) out.set(v.id, d.path)
      }
      for (const c of d.data.configurations ?? []) out.set(c.id, d.path)
    }
  }
  return out
}

/** Paths of the documents a document references (any `sg.*` id it does not define itself). */
export function dependencies(doc: LoadedDocument, defs: ReadonlyMap<string, string>): string[] {
  const out = new Set<string>()
  const walk = (n: unknown) => {
    if (typeof n === "string") {
      const path = defs.get(n)
      if (path && path !== doc.path) out.add(path)
    } else if (Array.isArray(n)) n.forEach(walk)
    else if (n && typeof n === "object") for (const [k, v] of Object.entries(n)) if (k !== "private") walk(v)
  }
  walk(doc.data)
  return [...out].sort()
}

export interface ClosureViolation {
  document: string
  dependsOn: string
  via: string[]
}

/** For each selected document, any unselected document reachable through dependencies. */
export function closureViolations(documents: readonly LoadedDocument[], selected: ReadonlySet<string>): ClosureViolation[] {
  const defs = definitions(documents)
  const byPath = new Map(documents.map((d) => [d.path, d]))
  const deps = new Map(documents.map((d) => [d.path, dependencies(d, defs)]))
  const out: ClosureViolation[] = []
  for (const start of [...selected].sort()) {
    const seen = new Set([start])
    const queue: string[][] = [[start]]
    while (queue.length) {
      const path = queue.shift()!
      for (const next of deps.get(path.at(-1)!) ?? []) {
        if (seen.has(next)) continue
        seen.add(next)
        if (!selected.has(next)) out.push({ document: idOf(byPath.get(start)!), dependsOn: idOf(byPath.get(next)!), via: path.map((p) => idOf(byPath.get(p)!)) })
        else queue.push([...path, next])
      }
    }
  }
  return out
}

const idOf = (d: LoadedDocument) => (d.data as unknown as Obj).id as string
