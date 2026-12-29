// The readable layer for one choice (a company's specification). In the reference specification each
// readable token (the color/… variables in Mode, and Shadgentic – Components) follows the shadcn token it
// names, because the reference holds every option and a token holds one value per option. A company
// has one choice, so there the direction flips, as in its Figma file: the readable token holds the
// chosen value, and shadcn's token follows it. Values are unchanged in every configuration. Pure.

import { buildModel, resolveConfiguration, type Snapshot, type SnapshotCollection, type SnapshotValue, type SnapshotVariable } from "@shadgentic/tokens"
import type { InputDocument } from "@shadgentic/validation"
import { CANONICAL, COLOR_MODE, MODES } from "./review.ts"
import { SPECIFICATION_FILES } from "./specification.ts"

type Obj = Record<string, any>
export const READABLE_SETS = ["contracts/tokens/sg-semantic.json", "contracts/tokens/sg-component.json"] as const
const READABLE = /^sg\.token\.sg-(semantic|component)\.(.+)$/

/** The readable name of a readable token id (`button.default.background`), or undefined. */
export const readableName = (id: string) => READABLE.exec(id)?.[2]
/** The CSS variable a readable token is declared as in a company's stylesheet. */
export const readableVariable = (id: string) => `--sg-${readableName(id)!.replaceAll(".", "-")}`
/**
 * The Figma collections of the readable layer: semantic colours live in Mode, beside shadcn's colours,
 * and component tokens in their own collection with one value. A Figma alias reads the mode of the
 * collection it points to, so semantic colours in a collection with its own Light and Dark would need
 * a second switch; in Mode, the one switch changes every colour. Their names (color/…) are new there.
 */
export const READABLE_COLLECTIONS = { semantic: { name: "Mode", modes: ["Light", "Dark"] }, component: { name: "Shadgentic – Components", modes: ["Value"] } } as const
/** The Figma variable a readable token is in a company's file. */
export const readableFigmaVariable = (id: string) => ({ collection: READABLE_COLLECTIONS[READABLE.exec(id)![1] as "semantic" | "component"].name, name: readableName(id)!.replaceAll(".", "/") })

/** Rewrites every alias and expression reference through `to`. */
const relink = (x: unknown, to: ReadonlyMap<string, string>): any =>
  Array.isArray(x)
    ? x.map((v) => relink(v, to))
    : x && typeof x === "object"
      ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, (k === "alias" || k === "ref") && typeof v === "string" ? (to.get(v) ?? v) : relink(v, to)]))
      : x

/**
 * The specification for `configuration` with the readable layer flipped: each readable token takes
 * the value its shadcn token has in that choice (references to other named tokens relinked to their
 * readable names), and the shadcn token follows it. A token that varies only with light and dark
 * hands over all its values. The bindings carry each readable token whose shadcn token they map:
 * the code binding as `--sg-<name>`, the Figma binding as a variable of the readable collections.
 */
export function withReadableLayer(documents: readonly InputDocument[], configuration = CANONICAL): InputDocument[] {
  const parse = (prefix: string) => documents.filter((d) => d.path.startsWith(prefix)).map((d) => ({ path: d.path, doc: JSON.parse(d.content) as Obj }))
  const sets = parse("contracts/tokens/")
  const model = buildModel(parse("contracts/configurations/").map((d) => d.doc) as never, sets.map((s) => s.doc) as never)
  const c = resolveConfiguration(model, configuration, { [COLOR_MODE]: MODES.light })
  if (!c.ok) throw new Error(`${configuration} does not resolve`)
  const selection = new Map(c.selection)
  const readable = sets.filter((s) => (READABLE_SETS as readonly string[]).includes(s.path)).flatMap((s) => s.doc.tokens as Obj[])
  if (!readable.length) throw new Error("the specification has no readable token sets")
  const named = new Map<string, Obj>()
  for (const r of readable) {
    if (!r.value?.alias) throw new Error(`${r.id} does not follow a shadcn token; the specification is already flipped`)
    named.set(r.value.alias as string, r)
  }
  const nameOf = new Map([...named].map(([t, r]) => [t, r.id as string]))
  const tokens = new Map(sets.flatMap((s) => (s.doc.tokens as Obj[]).map((t) => [t.id as string, t] as const)))
  for (const [id, r] of named) {
    const t = tokens.get(id)
    if (!t) throw new Error(`${r.id} follows ${id}, which does not exist`)
    const follow = { alias: r.id }
    delete r.value
    if (t.value || t.axes?.[0] === COLOR_MODE) {
      // Unaxed, or light and dark only: the readable token takes the whole definition.
      if (t.value) r.value = relink(t.value, nameOf)
      else Object.assign(r, { axes: t.axes, values: relink(t.values, nameOf) })
      delete t.axes
      delete t.values
      t.value = follow
      continue
    }
    const axis = t.axes?.[0] as string
    const slot = (t.values as Obj[] | undefined)?.find((v) => v.select[axis] === selection.get(axis))
    if (!slot) throw new Error(`${id} has no value for ${selection.get(axis) ?? axis}`)
    r.value = relink(slot.value, nameOf)
    slot.value = follow
  }
  const figma = parse(SPECIFICATION_FILES.figmaBinding).map((b) => {
    const bound = new Map(((b.doc.variables ?? []) as Obj[]).map((v) => [v.token as string, v]))
    const added = [...named].flatMap(([id, r]) => {
      const v = bound.get(id)
      if (!v) return []
      const { private: _, verification: __, ...rest } = v
      return [{ ...rest, token: r.id, ...readableFigmaVariable(r.id), verification: { status: "pending" } }]
    })
    const modes = (b.doc.modes ?? []) as Obj[]
    const colorMode = modes.find((m) => m.axis === COLOR_MODE)
    // Semantic colours share the colour-mode collection; elsewhere they would take its modes too.
    const semanticModes = colorMode && colorMode.collection !== READABLE_COLLECTIONS.semantic.name ? [{ ...colorMode, collection: READABLE_COLLECTIONS.semantic.name }] : []
    return { path: b.path, doc: { ...b.doc, modes: [...modes, ...semanticModes], variables: [...added, ...((b.doc.variables ?? []) as Obj[])] } }
  })
  const binding = parse(SPECIFICATION_FILES.codeBinding).map((b) => {
    const mapped = new Map(((b.doc.tokens ?? []) as Obj[]).map((m) => [m.token as string, m]))
    const added = [...named].flatMap(([id, r]) => {
      const m = mapped.get(id)
      return m?.transform?.name === "css-variable" ? [{ ...m, token: r.id, transform: { name: "css-variable", params: { name: readableVariable(r.id) } } }] : []
    })
    return { path: b.path, doc: { ...b.doc, tokens: [...added, ...((b.doc.tokens ?? []) as Obj[])] } }
  })
  const changed = new Map([...sets, ...figma, ...binding].map((s) => [s.path, `${JSON.stringify(s.doc, null, 2)}\n`]))
  return documents.map((d) => (changed.has(d.path) ? { path: d.path, content: changed.get(d.path)! } : d))
}

/**
 * The Figma state a company file has for `configuration`, from the recorded state of the official
 * file: every collection keeps only the chosen column (light and dark both), the readable collections
 * hold the values, and shadcn's variables point at them. `documents` is the flipped specification.
 * The plugin brings a fresh copy of the library to exactly this state.
 */
export function readableSnapshot(snapshot: Snapshot, documents: readonly InputDocument[], configuration = CANONICAL): Snapshot {
  const parse = (prefix: string) => documents.filter((d) => d.path.startsWith(prefix)).map((d) => JSON.parse(d.content) as Obj)
  const model = buildModel(parse("contracts/configurations/") as never, parse("contracts/tokens/") as never)
  const c = resolveConfiguration(model, configuration, { [COLOR_MODE]: MODES.light })
  if (!c.ok) throw new Error(`${configuration} does not resolve`)
  const binding = parse(SPECIFICATION_FILES.figmaBinding)[0]
  if (!binding) throw new Error("the specification has no Figma binding")
  const kept = new Map<string, string[]>()
  for (const m of (binding.modes ?? []) as Obj[]) if (m.axis !== COLOR_MODE) kept.set(m.collection, [m.values[c.selection.get(m.axis) as string]])
  const key = (collection: string, name: string) => `${collection}\u0000${name}`
  const tokenAt = new Map(((binding.variables ?? []) as Obj[]).map((v) => [key(v.collection, v.name), v.token as string]))
  const variableOf = new Map(((binding.variables ?? []) as Obj[]).map((v) => [v.token as string, { collection: v.collection as string, name: v.name as string }]))
  const followers = new Map<string, string>()
  for (const s of parse("contracts/tokens/"))
    for (const t of s.tokens as Obj[]) {
      if (readableName(t.id)) continue
      // In the flipped specification a shadcn token follows its readable token in the chosen slot.
      const defs = t.value ? [t.value] : ((t.values ?? []) as Obj[]).map((v) => v.value)
      const r = defs.map((d) => d?.alias).find((a) => typeof a === "string" && readableName(a))
      if (r) followers.set(t.id, r)
    }
  const relink = (v: SnapshotValue): SnapshotValue => {
    if (!("alias" in v)) return v
    const token = tokenAt.get(key(v.alias.collection, v.alias.name))
    const r = token ? followers.get(token) : undefined
    return r && variableOf.has(r) ? { alias: readableFigmaVariable(r) } : v
  }
  const collections = snapshot.collections.map((col) => {
    const modes = kept.get(col.name)?.filter((m) => col.modes.includes(m)) ?? col.modes
    return { ...col, modes, defaultMode: modes.includes(col.defaultMode as string) ? col.defaultMode : modes[0] }
  })
  const modesOf = new Map(collections.map((col) => [col.name, col.modes]))
  const variables = snapshot.variables.map((v) => ({ ...v, values: Object.fromEntries(Object.entries(v.values).filter(([m]) => modesOf.get(v.collection)?.includes(m))) }))
  const added: typeof variables = []
  for (const v of variables) {
    const token = tokenAt.get(key(v.collection, v.name))
    const r = token ? followers.get(token) : undefined
    if (!r || !variableOf.has(r)) continue
    const target = readableFigmaVariable(r)
    const semantic = target.collection === READABLE_COLLECTIONS.semantic.name
    const entries = Object.entries(v.values)
    if (!semantic && entries.length !== 1) throw new Error(`${v.collection}/${v.name} keeps ${entries.length} values; a component token takes one`)
    if (snapshot.variables.some((x) => x.collection === target.collection && x.name === target.name)) throw new Error(`${target.collection}/${target.name} already exists in the recorded state`)
    const { private: _, ...rest } = v
    // A new variable has no Figma ids until the plugin creates it (the template carries none either).
    added.push({ ...rest, ...target, hiddenFromPublishing: false, values: semantic ? Object.fromEntries(entries.map(([m, x]) => [m, relink(x)])) : { Value: relink(entries[0]![1]) } } as SnapshotVariable)
    v.values = Object.fromEntries(entries.map(([m]) => [m, { alias: target }]))
  }
  // Mode is already there; only the collections the official file doesn't have are added.
  const readableCollections = Object.values(READABLE_COLLECTIONS)
    .filter((x) => !collections.some((col) => col.name === x.name))
    .map((x) => ({ name: x.name, modes: [...x.modes], defaultMode: x.modes[0] }) as SnapshotCollection)
  return { ...snapshot, collections: [...collections, ...readableCollections], variables: [...variables, ...added] }
}
