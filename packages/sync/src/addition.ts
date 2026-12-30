// New tokens (decided 2026-12-30): a change whose `before` is null adds a token. Only a new step of a
// scale Tailwind has classes for (a line height, a spacing step, a palette colour…) can be added, beside
// steps the design system already has: the new token takes their tier and type, and gets a Figma
// variable and a CSS variable named like theirs, so Figma, code and the contracts stay one system.

import type { SnapshotVariable } from "@shadgentic/tokens"
import type { InputDocument } from "@shadgentic/validation"
import type { Change, Json } from "./proposal.ts"
import { SPECIFICATION_FILES } from "./specification.ts"
import { perToken, probeClass, scaleOf, scaleVariable } from "./tailwind-adapter.ts"

type Obj = Record<string, any>
const SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** A change that adds its token. */
export const isNew = (c: Pick<Change, "before">) => c.before === null

/** Why a token id can't be a new step of a scale, or undefined when it can. */
export function newStepProblem(id: string): string | undefined {
  const scale = scaleOf(id)
  if (!scale) return "only a new step of a scale with Tailwind classes (a spacing step, a font size, a line height, a palette colour…) can be added"
  if (!id.slice(scale.family.length + 1).split(".").every((s) => SEGMENT.test(s))) return "a step's name is lowercase letters, digits and dashes"
  return undefined
}

/** The step of a scale token as a Figma path: sg.token.base.color.blue.600 → blue/600. */
const pathOf = (family: string, id: string) => id.slice(family.length + 1).split(".").join("/")

/** For each scale, its Figma variables' collection and the name before the step (Primitives, line-height/), from the bound steps. */
function bases(figmaBinding: Obj) {
  const out = new Map<string, { family: string; collection: string; base: string; sibling: Obj }>()
  for (const v of (figmaBinding.variables ?? []) as Obj[]) {
    const scale = scaleOf(v.token)
    const path = scale && pathOf(scale.family, v.token)
    if (!scale || !path || !(v.name as string).endsWith(path)) continue
    const base = (v.name as string).slice(0, -path.length)
    const k = `${scale.family}\u0000${v.collection}\u0000${base}`
    if (!out.has(k)) out.set(k, { family: scale.family, collection: v.collection, base, sibling: v })
  }
  return [...out.values()]
}

/** The Figma variable a new step gets, named like its scale's bound steps, with the one it is named after. */
export function figmaVariableOf(id: string, figmaBinding: Obj): { collection: string; name: string; sibling: Obj } | undefined {
  const scale = scaleOf(id)
  const b = scale && bases(figmaBinding).find((x) => x.family === scale.family)
  return b ? { collection: b.collection, name: `${b.base}${pathOf(b.family, id)}`, sibling: b.sibling } : undefined
}

/** What a request shows about a new step, so a reviewer sees whether it fits its scale and where it lands. */
export interface NewStep {
  /** The steps around it, by size (a colour by its step number), at most two on each side, itself included. */
  steps: { token: string; value: Json }[]
  /** Its Figma variable: Primitives / line-height/5xl. */
  figma?: string
  /** Its CSS variable (--base-line-height-5xl) and a class that reads it (text-5xl). */
  variable: string
  className: string
  /** Read as the line height of its text size, which the class sets too. */
  ratio: boolean
}

/** `tokens`: every token id after the change; `valueOf`: a token's resolved value. */
export function newStepContext(id: string, tokens: Iterable<string>, figmaBinding: Obj, valueOf: (id: string) => Json): NewStep | undefined {
  const scale = scaleOf(id)
  if (!scale) return undefined
  const parent = id.slice(0, id.lastIndexOf("."))
  const size = (t: string) => {
    const v = valueOf(t) as Obj | null
    const n = v?.type === "dimension" ? (v.unit === "rem" ? v.value * 16 : v.value) : v?.type === "number" ? v.number : Number.parseFloat(t.slice(parent.length + 1).replace("-", "."))
    return Number.isFinite(n) ? (n as number) : 0
  }
  const steps = [...tokens].filter((t) => t.slice(0, t.lastIndexOf(".")) === parent && scaleOf(t) === scale).sort((a, b) => size(a) - size(b))
  const at = steps.indexOf(id)
  const v = figmaVariableOf(id, figmaBinding)
  return {
    steps: steps.slice(Math.max(0, at - 2), at + 3).map((token) => ({ token, value: valueOf(token) })),
    ...(v ? { figma: `${v.collection} / ${v.name}` } : {}),
    variable: scaleVariable(scale, id),
    className: probeClass(scale, id),
    ratio: Boolean(scale.per),
  }
}

/** The new step a Figma variable the binding doesn't know would be (Primitives/line-height/5xl → sg.token.base.line-height.5xl). */
export function newStepOf(collection: string, name: string, figmaBinding: Obj): string | undefined {
  for (const b of bases(figmaBinding)) {
    if (b.collection !== collection || !name.startsWith(b.base) || name.length === b.base.length) continue
    const id = `${b.family}.${name.slice(b.base.length).split("/").join(".")}`
    if (!newStepProblem(id) && figmaVariableOf(id, figmaBinding)?.name === name) return id
  }
  return undefined
}

/** The family's last entry in a list: a new step goes after it, so steps of a scale stay together. */
function insertAfterFamily(list: Obj[], family: string, entry: Obj) {
  let at = -1
  list.forEach((x, i) => (typeof x.token === "string" || typeof x.id === "string") && `${x.token ?? x.id}`.startsWith(`${family}.`) && (at = i))
  list.splice(at < 0 ? list.length : at + 1, 0, entry)
}

/**
 * Adds a new step to its token set, beside its siblings, with the change's value. Why not: the token
 * exists already, or it isn't a new step of a scale with steps in that token set.
 */
export function addToken(doc: Obj, c: Change): string | undefined {
  const problem = newStepProblem(c.token)
  if (problem) return problem
  if ((doc.tokens as Obj[]).some((t) => t.id === c.token)) return "the token exists already"
  if (c.select) return "a new step has one value"
  const family = scaleOf(c.token)!.family
  const sibling = (doc.tokens as Obj[]).find((t) => (t.id as string).startsWith(`${family}.`))
  if (!sibling) return `no step of its scale is in ${c.tokenSet}`
  insertAfterFamily(doc.tokens, family, { id: c.token, type: sibling.type, tier: sibling.tier, value: c.after })
  return undefined
}

/**
 * The bindings with each new step's Figma variable and CSS variable, copied from a sibling's mappings
 * (the same transform, direction and fidelity), not yet verified. Problems: no sibling to copy, a line
 * height without the font size it is read against, or a variable another token already has.
 */
export function addBindings(documents: readonly InputDocument[], changes: readonly Change[]): { documents: InputDocument[]; problems: string[] } {
  const added = [...new Set(changes.filter(isNew).map((c) => c.token))]
  if (!added.length) return { documents: [...documents], problems: [] }
  const doc = (path: string) => JSON.parse(documents.find((d) => d.path === path)!.content) as Obj
  const figma = doc(SPECIFICATION_FILES.figmaBinding)
  const code = doc(SPECIFICATION_FILES.codeBinding)
  const tokens = new Set(documents.filter((d) => d.path.startsWith("contracts/tokens/")).flatMap((d) => (JSON.parse(d.content).tokens as Obj[]).map((t) => t.id as string)))
  const problems: string[] = []
  for (const id of added) {
    const scale = scaleOf(id)!
    const variable = figmaVariableOf(id, figma)
    const sibling = (code.tokens as Obj[]).find((m) => (m.token as string).startsWith(`${scale.family}.`) && m.transform?.params?.name)
    if (!variable || !sibling) {
      problems.push(`${id}: no step of its scale has a ${variable ? "CSS" : "Figma"} variable to name it after`)
      continue
    }
    if ((figma.variables as Obj[]).some((v) => v.collection === variable.collection && v.name === variable.name)) problems.push(`${id}: the Figma variable ${variable.collection}/${variable.name} belongs to another token`)
    const name = scaleVariable(scale, id)
    if ((code.tokens as Obj[]).some((m) => m.transform?.params?.name === name)) problems.push(`${id}: the CSS variable ${name} belongs to another token`)
    const per = sibling.transform.params.per !== undefined ? perToken(scale, id) : undefined
    if (per && !tokens.has(per)) problems.push(`${id}: a line height is read against the font size of the same step, and ${per} doesn't exist`)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { private: _, verification: __, ...figmaShape } = variable.sibling
    insertAfterFamily(figma.variables, scale.family, { ...figmaShape, token: id, collection: variable.collection, name: variable.name, verification: { status: "pending" } })
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { verification: ___, ...codeShape } = sibling
    insertAfterFamily(code.tokens, scale.family, { ...codeShape, token: id, transform: { ...sibling.transform, params: { ...sibling.transform.params, name, ...(per ? { per } : {}) } }, verification: { status: "pending" } })
  }
  const text = (o: Obj) => `${JSON.stringify(o, null, 2)}\n`
  return {
    documents: documents.map((d) => (d.path === SPECIFICATION_FILES.figmaBinding ? { path: d.path, content: text(figma) } : d.path === SPECIFICATION_FILES.codeBinding ? { path: d.path, content: text(code) } : d)),
    problems,
  }
}

/**
 * The Figma variables new steps add to the recorded Figma state, shaped like the step each is named
 * after (type, publishing, scopes, code syntax with the step's name), with no values yet: the
 * approved updates give them.
 */
export function newVariables(changes: readonly Change[], figmaBinding: Obj, recorded: readonly SnapshotVariable[]): SnapshotVariable[] {
  const out: SnapshotVariable[] = []
  for (const id of new Set(changes.filter(isNew).map((c) => c.token))) {
    const v = figmaVariableOf(id, figmaBinding)
    const sibling = v && recorded.find((x) => x.collection === v.sibling.collection && x.name === v.sibling.name)
    if (!v || !sibling) continue
    const scale = scaleOf(id)!
    const [from, to] = [pathOf(scale.family, v.sibling.token).replaceAll("/", "-"), pathOf(scale.family, id).replaceAll("/", "-")]
    // var(--leading-4xl) → var(--leading-5xl): the sibling's code syntax, when it names the sibling's step.
    const syntax = Object.fromEntries(Object.entries(sibling.codeSyntax ?? {}).flatMap(([k, s]) => (new RegExp(`-${from}\\b`).test(s) ? [[k, s.replace(new RegExp(`-${from}\\b`), `-${to}`)]] : [])))
    out.push({
      collection: v.collection,
      name: v.name,
      resolvedType: sibling.resolvedType,
      inferredType: sibling.inferredType,
      ...(sibling.scopes ? { scopes: [...sibling.scopes] } : {}),
      ...(Object.keys(syntax).length ? { codeSyntax: syntax } : {}),
      values: {},
      hiddenFromPublishing: sibling.hiddenFromPublishing,
    } as unknown as SnapshotVariable)
  }
  return out
}
