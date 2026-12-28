// What a public build may contain: only Shadgentic ids present in the public dataset, and no
// internal markers or private identifier shapes.

import type { DocsDataset } from "./types"

/** Data markers: never anywhere in a public build. */
const INTERNAL_MARKERS = ["Internal audience: contains unpublished specification data", "VariableID:"]
/** Rendered markers: component code may contain them, rendered pages must not. */
const RENDERED_MARKERS = ["Internal preview with unpublished specification data"]
const RENDERED = /\.(html|rsc|body|segment)$/
const SG_ID = /sg\.(?:token|component|config|tokenset|binding|pattern)(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+/g

/**
 * Identifiers that code may name as conventions rather than data, each reviewed: the canonical
 * configuration id of the configuration contract (@shadgentic/explorer CANONICAL_CONFIGURATION).
 */
export const CODE_CONVENTIONS: readonly string[] = ["sg.config.canonical"]

export function publicIds(dataset: DocsDataset): Set<string> {
  const ids = new Set<string>(CODE_CONVENTIONS)
  const walk = (n: unknown) => {
    if (typeof n === "string") for (const m of n.matchAll(SG_ID)) ids.add(m[0])
    else if (Array.isArray(n)) n.forEach(walk)
    else if (n && typeof n === "object") Object.values(n).forEach(walk)
  }
  walk(dataset)
  return ids
}

/** Next.js splits a page's flight data over consecutive script chunks, which can cut an id in two; rejoined, every id is whole. */
const FLIGHT_BOUNDARY = /"\]\)<\/script><script>self\.__next_f\.push\(\[1,"/g

export function findUnpublished(file: string, raw: string, allowed: ReadonlySet<string>): string[] {
  const text = raw.replace(FLIGHT_BOUNDARY, "")
  const out: string[] = []
  for (const m of INTERNAL_MARKERS) if (text.includes(m)) out.push(`${file}: internal marker "${m}"`)
  if (RENDERED.test(file)) for (const m of RENDERED_MARKERS) if (text.includes(m)) out.push(`${file}: rendered internal marker "${m}"`)
  const unknown = new Set([...text.matchAll(SG_ID)].map((m) => m[0]).filter((id) => !allowed.has(id)))
  for (const id of [...unknown].sort().slice(0, 5)) out.push(`${file}: unpublished id ${id}`)
  return out
}
