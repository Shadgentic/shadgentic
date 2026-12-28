// Normalizes a read-only figma-console-mcp DTCG (2025 dialect) variable export into the
// committed Figma evidence snapshot. Run manually after a capture; never in CI.
//   node scripts/normalize-figma-export.ts <export.json> <collections.json> <keys.json>
// collections.json lists each collection's name, id, mode order and default mode, and
// keys.json lists [variableId, key, hiddenFromPublishing, remote] rows, both read from the
// Figma plugin API (the DTCG export has neither mode order nor variable keys).
// Completeness is checked independently of any digest: every exported variable must have
// exactly one key row and every key row exactly one exported variable.

import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
type Obj = { [key: string]: Json }

const [exportPath, collectionsPath, keysPath] = process.argv.slice(2)
if (!exportPath || !collectionsPath || !keysPath) {
  process.stderr.write("usage: normalize-figma-export <export.json> <collections.json> <keys.json>\n")
  process.exit(2)
}

const raw = readFileSync(exportPath)
const root = JSON.parse(raw.toString("utf8")) as Obj
const collections = JSON.parse(readFileSync(collectionsPath, "utf8")) as { name: string; id: string; modes: string[]; defaultMode: string }[]
const collectionById = new Map(collections.map((c) => [c.id, c]))
const meta = ((root.$extensions as Obj)["figma-console-mcp"] as Obj)
const capturedAt = meta.exportedAt as string
const keyRows = (JSON.parse(readFileSync(keysPath, "utf8")) as { rows: [string, string, number, number][] }).rows
const keyById = new Map(keyRows.map((r) => [r[0], r]))
if (keyById.size !== keyRows.length) throw new Error("Duplicate variable ids in keys.json")

interface Leaf {
  path: string[]
  node: Obj
}
const leaves: Leaf[] = []
const walk = (node: Obj, path: string[]) => {
  if ("$value" in node) return void leaves.push({ path, node })
  for (const [k, v] of Object.entries(node)) if (!k.startsWith("$") && v && typeof v === "object" && !Array.isArray(v)) walk(v, [...path, k])
}
walk(root, [])

// DTCG paths are "<collection slug>.<name segments>"; "@" marks a leaf that is also a group.
const nameOf = (path: string[]) => path.slice(1).filter((s, i, a) => !(s === "@" && i === a.length - 1)).join("/")
const ext = (l: Leaf) => (l.node.$extensions as Obj)["figma-console-mcp"] as Obj
const byPath = new Map<string, Leaf>()
for (const l of leaves) {
  byPath.set(l.path.join("."), l)
  if (l.path.at(-1) === "@") byPath.set(l.path.slice(0, -1).join("."), l)
}

const value = (v: Json, resolvedType: string): Obj => {
  if (typeof v === "string" && /^\{.+\}$/.test(v)) {
    const target = byPath.get(v.slice(1, -1))
    if (!target) throw new Error(`Unresolvable alias ${v}`)
    return { alias: { collection: collectionById.get(ext(target).collectionId as string)!.name, name: nameOf(target.path) } }
  }
  if (resolvedType === "COLOR") {
    const c = v as Obj
    if (c.colorSpace !== "srgb") throw new Error(`Unexpected color space ${String(c.colorSpace)}`)
    return { color: { components: c.components, alpha: (c.alpha as number | undefined) ?? 1 } }
  }
  if (resolvedType === "FLOAT") return { float: typeof v === "number" ? v : ((v as Obj).value as number) }
  if (resolvedType === "STRING") return { string: v as string }
  throw new Error(`Unexpected type ${resolvedType}`)
}

const variables = leaves.map((l) => {
  const e = ext(l)
  const collection = collectionById.get(e.collectionId as string)
  if (!collection) throw new Error(`Unknown collection ${String(e.collectionId)}`)
  const resolvedType = e.figmaResolvedType as string
  const values: Obj = { [e.primaryMode as string]: value(l.node.$value as Json, resolvedType) }
  for (const [mode, v] of Object.entries((e.modes as Obj | undefined) ?? {})) values[mode] = value(v, resolvedType)
  const ordered: Obj = {}
  for (const mode of collection.modes) {
    if (!(mode in values)) throw new Error(`${collection.name}/${nameOf(l.path)} has no value for ${mode}`)
    ordered[mode] = values[mode]!
  }
  return {
    collection: collection.name,
    name: nameOf(l.path),
    resolvedType,
    inferredType: l.node.$type as string,
    ...(l.node.$description ? { description: l.node.$description } : {}),
    ...(e.scopes ? { scopes: e.scopes } : {}),
    ...(e.codeSyntax ? { codeSyntax: e.codeSyntax } : {}),
    values: ordered,
    hiddenFromPublishing: Boolean(keyById.get(e.variableId as string)?.[2]),
    private: { variableId: e.variableId as string, key: keyById.get(e.variableId as string)?.[1] as string },
  }
})
const exportedIds = new Set(variables.map((v) => v.private.variableId))
const missingKey = variables.filter((v) => !v.private.key).map((v) => v.private.variableId)
const extraKey = keyRows.filter((r) => !exportedIds.has(r[0])).map((r) => r[0])
if (exportedIds.size !== variables.length || missingKey.length || extraKey.length || keyRows.some((r) => r[3])) {
  throw new Error(`Incomplete capture: ${missingKey.length} variables without a key, ${extraKey.length} keys without a variable`)
}

const order = new Map(collections.map((c, i) => [c.name, i]))
variables.sort((a, b) => order.get(a.collection)! - order.get(b.collection)! || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

const snapshot = {
  snapshotVersion: 2,
  capturedAt,
  source: {
    tool: "figma-console-mcp",
    toolVersion: meta.mcpVersion,
    method: "Desktop Bridge, read-only DTCG 2025 export (exact float values); mode order read from the plugin API",
    library: "Shadgentic",
    rawExportSha256: createHash("sha256").update(raw).digest("hex"),
    private: { fileKey: meta.figmaFileKey },
  },
  completeness: {
    variables: variables.length,
    keyRows: keyRows.length,
    perCollection: Object.fromEntries(collections.map((c) => [c.name, variables.filter((v) => v.collection === c.name).length])),
    hiddenFromPublishing: variables.filter((v) => v.hiddenFromPublishing).length,
  },
  collections: collections.map((c) => ({ name: c.name, modes: c.modes, defaultMode: c.defaultMode, private: { id: c.id } })),
  variables,
}

const out = fileURLToPath(new URL("../evidence/figma/variables.snapshot.json", import.meta.url))
writeFileSync(out, JSON.stringify(snapshot, null, 1) + "\n")
process.stdout.write(`${variables.length} variables -> ${out}\n`)
