// Walks JSON Schemas by instance path, resolving $ref across the bundled schemas.
// Test infrastructure only.

import { documentSchemas, publicSchemas, supportingSchemas } from "@shadgentic/contracts"

type Schema = { [key: string]: unknown }
const byId = new Map<string, Schema>()
for (const s of new Set([...supportingSchemas, ...Object.values(documentSchemas), ...Object.values(publicSchemas)])) {
  byId.set((s as { $id: string }).$id, s as Schema)
}

export function resolve(schema: Schema, base: string): [Schema, string] {
  const ref = schema.$ref as string | undefined
  if (!ref) return [schema, base]
  const [file, pointer] = ref.split("#")
  const id = file ? new URL(file, base).href : base
  let node: unknown = byId.get(id)
  for (const seg of (pointer ?? "").split("/").filter(Boolean)) node = (node as Schema)[seg.replace(/~1/g, "/").replace(/~0/g, "~")]
  return resolve(node as Schema, id)
}

/** Direct child schemas of `schema` for one instance segment (`*` for array items or map values). */
export function children(schema: Schema, base: string, seen = new Set<Schema>()): Map<string, [Schema, string][]> {
  const out = new Map<string, [Schema, string][]>()
  const add = (k: string, s: unknown, b: string) => {
    if (s === true || s === false || !s) return
    if (!out.has(k)) out.set(k, [])
    out.get(k)!.push([s as Schema, b])
  }
  const visit = (raw: Schema, b: string) => {
    const [s, sb] = resolve(raw, b)
    if (seen.has(s)) return
    seen.add(s)
    for (const [k, v] of Object.entries((s.properties as Schema) ?? {})) add(k, v, sb)
    if (s.items) add("*", s.items, sb)
    if (s.additionalProperties && typeof s.additionalProperties === "object") add("*", s.additionalProperties, sb)
    for (const key of ["allOf", "oneOf", "anyOf"]) for (const sub of (s[key] as Schema[]) ?? []) visit(sub, sb)
    for (const key of ["then", "else"]) if (s[key] && typeof s[key] === "object") visit(s[key] as Schema, sb)
  }
  visit(schema, base)
  return out
}

export function rootOf(kind: string, which: "document" | "public"): [Schema, string] {
  const s = (which === "document" ? documentSchemas : publicSchemas)[kind as keyof typeof documentSchemas] as unknown as Schema
  return [s, s.$id as string]
}

/** Every property name reachable below `schema`, with the name of its parent property. */
export function reachableKeys(schema: Schema, base: string): [string, string | undefined][] {
  const out: [string, string | undefined][] = []
  const seen = new Set<Schema>()
  const walk = (s: Schema, b: string, parent: string | undefined) => {
    const [r, rb] = resolve(s, b)
    if (seen.has(r)) return
    seen.add(r)
    for (const [k, list] of children(r, rb)) {
      if (k !== "*") out.push([k, parent])
      for (const [child, cb] of list) walk(child, cb, k === "*" ? parent : k)
    }
  }
  walk(schema, base, undefined)
  return out
}
