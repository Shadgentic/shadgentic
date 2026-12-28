// Synthetic scaling inputs derived from the specification, with different dependency graphs.
// They are benchmark inputs only: never written to the specification or any production output.
//
// Component shapes (each a valid component contract next to the real specification):
//   button-copy     the Button graph: component tokens -> semantic -> base color -> primitives
//   root-only       only the root part's bindings and requirements (a smaller graph)
//   shallow         bindings point at the tokens Button's component tokens alias (one level less)
//   own-token-set   bindings point at a dedicated copy of Button's component tokens in a new set
// Token scaling copies the literal-only primitives set under new ids.

import type { InputDocument } from "@shadgentic/validation"

export const SHAPES = ["button-copy", "root-only", "shallow", "own-token-set"] as const
export type Shape = (typeof SHAPES)[number]

type Obj = Record<string, any>
const BUTTON = "contracts/components/button.json"
const doc = (path: string, value: unknown): InputDocument => ({ path, content: JSON.stringify(value) })

/** `count` synthetic components of one shape, plus any token sets they need. */
export function syntheticComponents(inputs: readonly InputDocument[], shape: Shape, count: number): InputDocument[] {
  const button = JSON.parse(inputs.find((i) => i.path === BUTTON)!.content) as Obj
  const sets = inputs.filter((i) => i.path.startsWith("contracts/tokens/")).map((i) => JSON.parse(i.content) as Obj)
  const tokens = new Map(sets.flatMap((s) => (s.tokens as Obj[]).map((t) => [t.id as string, t])))
  const out: InputDocument[] = []
  for (let k = 0; k < count; k++) {
    const id = `sg.component.syn-${shape}-${k}`
    let bindings = button.tokenBindings as Obj[]
    let required = button.required as Obj[]
    if (shape === "root-only") {
      bindings = bindings.filter((b) => b.part === "part.root")
      required = required.filter((r) => r.part === "part.root")
    } else if (shape === "shallow") {
      // The canonical (first) variant's alias target, when the bound token is an alias.
      const target = (id: string) => {
        const t = tokens.get(id)
        const v = t?.value ?? t?.values?.[0]?.value
        return typeof v?.alias === "string" ? v.alias : id
      }
      bindings = bindings.map((b) => (b.token ? { ...b, token: target(b.token) } : b))
    } else if (shape === "own-token-set") {
      const prefix = "sg.token.component.button."
      const own = `sg.token.component.syn-${k}.`
      const style = sets.find((s) => (s.tokens as Obj[]).some((t) => t.id.startsWith(prefix)))!
      const copied = (style.tokens as Obj[]).filter((t) => t.id.startsWith(prefix)).map((t) => JSON.parse(JSON.stringify(t).replaceAll(`"${prefix}`, `"${own}`)))
      out.push(doc(`contracts/tokens/syn-${k}.json`, { ...style, id: `sg.tokenset.syn-${k}`, title: `Synthetic ${k}`, tokens: copied }))
      bindings = bindings.map((b) => (b.token?.startsWith(prefix) ? { ...b, token: own + b.token.slice(prefix.length) } : b))
    }
    out.push(doc(`contracts/components/syn-${shape}-${k}.json`, { ...button, id, title: `Synthetic ${shape} ${k}`, tokenBindings: bindings, required }))
  }
  return out
}

/** `copies` renamed copies of the literal-only primitives token set. */
export function syntheticTokenSets(inputs: readonly InputDocument[], copies: number): InputDocument[] {
  const primitives = inputs.find((i) => i.path === "contracts/tokens/primitives.json")!.content
  const id = (JSON.parse(primitives) as Obj).id as string
  return Array.from({ length: copies }, (_, k) =>
    ({ path: `contracts/tokens/syn-primitives-${k}.json`, content: primitives.replaceAll('"sg.token.', `"sg.token.syn${k}.`).replaceAll(`"${id}"`, `"sg.tokenset.syn-primitives-${k}"`) }),
  )
}

/**
 * Every token set copied `factor - 1` times under new ids, so the token volume is multiplied by
 * `factor` with the same dependency structure (each copy references only itself and the
 * configuration).
 */
export function syntheticTokenVolume(inputs: readonly InputDocument[], factor: number): InputDocument[] {
  const sets = inputs.filter((i) => i.path.startsWith("contracts/tokens/"))
  return Array.from({ length: factor - 1 }, (_, k) =>
    sets.map((s) => {
      const id = (JSON.parse(s.content) as Obj).id as string
      return { path: s.path.replace(".json", `-x${k}.json`), content: s.content.replaceAll('"sg.token.', `"sg.token.x${k}.`).replaceAll(`"${id}"`, `"${id}-x${k}"`) }
    }),
  ).flat()
}
