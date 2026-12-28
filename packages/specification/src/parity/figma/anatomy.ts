// Figma anatomy resolution (docs/specs/bindings.md, Figma anatomy; ADR S6-22). The binding's
// declarative anatomy maps each canonical part to the layers that represent it. Per variant:
//   identity declared   the layer (or its text) whose component-property reference equals the
//                       mapped property's private propertyId: verified identity. Found away from
//                       the declared path it is still the identity ("moved"). Not found, a layer at
//                       the path is only a candidate and is never used ("identity-mismatch").
//   no identity         the layer at the declared path: structural identity ("structural").
// A representation whose presence condition does not hold expects no layer ("absent"; a layer
// there is "unexpected"). Missing, duplicate, ambiguous and incompatible targets are explicit.
// Pure: no file system; conditions use the validation condition engine.

import type { ComponentConditions } from "@shadgentic/validation"

type Obj = Record<string, any>

export type ResolutionStatus = "resolved" | "moved" | "structural" | "absent" | "missing" | "duplicate" | "identity-mismatch" | "incompatible" | "unexpected" | "ambiguous"
/** Statuses whose layer is used as the part's representation. */
const USED = new Set<ResolutionStatus>(["resolved", "moved", "structural"])

export interface PartResolution {
  part: string
  status: ResolutionStatus
  /** The representation's path, or where the identity was found when it moved. */
  path?: string[]
  /** Layer paths found by name only (never used). */
  candidates?: string[][]
}

export interface AnatomyMapping {
  /** Parts the binding maps; parts not listed have no layer rule. */
  parts: ReadonlySet<string>
  /** Resolves one decoded variant: the layer of each part it uses, and every part's result. */
  resolve(variant: Obj, variables: ReadonlyMap<string, unknown>): { layers: Map<string, Obj>; results: PartResolution[] }
}

interface Located {
  node: Obj
  path: string[]
}

function* walk(nodes: readonly Obj[] | undefined, at: string[] = []): Generator<Located> {
  for (const node of nodes ?? []) {
    const path = [...at, node.name as string]
    yield { node, path }
    yield* walk(node.children as Obj[] | undefined, path)
  }
}

const samePath = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i])
// A frame's first text stands in for the frame only when its children were not captured
// (pre-6b-3 snapshots); with recursive capture the text layer itself carries the reference.
const referenceOf = (node: Obj, reference: string) => node.propertyRefs?.[reference] ?? (node.children?.length ? undefined : node.text?.propertyRefs?.[reference])

/** Compiles the anatomy of one binding component entry. Identities resolve through the entry's private property ids. */
export function anatomyMapping(entry: Obj, conditions: ComponentConditions): AnatomyMapping {
  const propertyIds = new Map(((entry.properties ?? []) as Obj[]).map((p) => [p.figma.name as string, p.private?.propertyId as string | undefined]))
  const parts = ((entry.anatomy ?? []) as Obj[]).map((a) => ({
    part: a.part as string,
    representations: (a.representations as Obj[]).map((r) => {
      const id = r.identity ? propertyIds.get(r.identity.property) : undefined
      if (r.identity && !id) throw new Error(`${entry.set.name}: anatomy identity "${r.identity.property}" of ${a.part} has no private propertyId.`)
      return { path: r.path as string[], layerType: r.layerType as string | undefined, identity: r.identity ? { reference: r.identity.reference as string, id: id! } : undefined, cardinality: r.cardinality as "1" | "0..1", when: r.when ? conditions.compile(r.when) : undefined }
    }),
  }))

  return {
    parts: new Set(parts.map((p) => p.part)),
    resolve(variant, variables) {
      // An empty path is the variant root itself (a set drawn for one part).
      const located = [{ node: { ...variant.root, name: "", type: "COMPONENT", children: variant.children }, path: [] as string[] }, ...walk(variant.children as Obj[])]
      const layers = new Map<string, Obj>()
      const results: PartResolution[] = []
      for (const { part, representations } of parts) {
        const active = representations.filter((r) => !r.when || conditions.holds(r.when, variables as never))
        const one = (status: ResolutionStatus, extra: Omit<PartResolution, "part" | "status"> = {}) => results.push({ part, status, ...extra })
        if (!active.length) {
          // No representation expected here: any declared layer is unexpected.
          const stray = representations.find((r) => located.some((l) => (r.identity ? referenceOf(l.node, r.identity.reference) === r.identity.id : samePath(l.path, r.path))))
          one(stray ? "unexpected" : "absent", stray ? { path: stray.path } : {})
          continue
        }
        const found = active.map((r) => {
          if (r.identity) {
            const byId = located.filter((l) => referenceOf(l.node, r.identity!.reference) === r.identity!.id)
            if (byId.length === 1) return { r, hit: byId[0]!, status: samePath(byId[0]!.path, r.path) ? ("resolved" as const) : ("moved" as const) }
            if (byId.length > 1) return { r, status: "duplicate" as const }
            const named = located.filter((l) => samePath(l.path, r.path))
            return { r, status: named.length ? ("identity-mismatch" as const) : r.cardinality === "1" ? ("missing" as const) : ("absent" as const), candidates: named.map((l) => l.path) }
          }
          const atPath = located.filter((l) => samePath(l.path, r.path))
          if (atPath.length === 1) return { r, hit: atPath[0]!, status: "structural" as const }
          return { r, status: atPath.length > 1 ? ("duplicate" as const) : r.cardinality === "1" ? ("missing" as const) : ("absent" as const) }
        })
        const hits = found.filter((f) => f.hit)
        if (hits.length > 1) {
          one("ambiguous", { candidates: hits.map((h) => h.hit!.path) })
          continue
        }
        const f = hits[0] ?? found[0]!
        if (f.hit && f.r.layerType && f.hit.node.type !== f.r.layerType) {
          one("incompatible", { path: f.hit.path })
          continue
        }
        one(f.status, { path: f.hit?.path ?? f.r.path, ...("candidates" in f && f.candidates?.length ? { candidates: f.candidates } : {}) })
        if (f.hit && USED.has(f.status)) layers.set(part, f.hit.node)
      }
      return { layers, results }
    },
  }
}

/** Problem statuses: anything but a used layer or an expected absence. */
export const isProblem = (s: ResolutionStatus) => !USED.has(s) && s !== "absent"
