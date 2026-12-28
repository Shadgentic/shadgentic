// Independent resolution of the Figma snapshot: follows aliases with one selected mode per
// collection, as Figma does. Used to check that the imported contracts reproduce Figma.

import type { Snapshot, SnapshotValue } from "@shadgentic/tokens"

export type FigmaResolved = { color: [number, number, number, number] } | { float: number } | { string: string } | { error: string }

export function figmaResolver(snapshot: Snapshot, modes: Record<string, string>) {
  const byKey = new Map(snapshot.variables.map((v) => [`${v.collection}::${v.name}`, v]))
  const resolve = (collection: string, name: string, seen: string[] = []): FigmaResolved => {
    const key = `${collection}::${name}`
    if (seen.includes(key)) return { error: `cycle ${[...seen, key].join(" -> ")}` }
    const v = byKey.get(key)
    if (!v) return { error: `unknown ${key}` }
    const mode = modes[collection] ?? snapshot.collections.find((c) => c.name === collection)!.modes[0]!
    const value: SnapshotValue | undefined = v.values[mode]
    if (!value) return { error: `no value for ${mode}` }
    if ("alias" in value) return resolve(value.alias.collection, value.alias.name, [...seen, key])
    if ("color" in value) return { color: [...value.color.components, value.color.alpha] }
    return value
  }
  return resolve
}
