// Checkpoint and Confirmation (Step 6g-3a). Each page draws a composed component's root by hand,
// with that component's own tokens (Marker's separator rule, Item's outline), around a slot of house
// components; the drawn frames depict the component whose token namespace they paint with (S6-100,
// maintainer decision D1). The evidence checks every variant of each committed composition snapshot
// against its contract and region mapping.

import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { compositionIdentities, compositionProblems, drawnIdentity, placedInstances, tokenOwners } from "../src/pattern-composition.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const C = (n: string) => `sg.component.${n}`
const inventory = () => json("inventory/inventory.json").entries as Obj[]
const bound = () => new Map((json("bindings/figma/shadgentic-library.json").components as Obj[]).map((c) => [c.set.name as string, c.use.contract as string]))
const identities = () => compositionIdentities(bound(), inventory())
const owners = () => tokenOwners(inventory())
const at = (part: string, paths: string[][], cardinality: string) => ({ part, representations: paths.map((path) => ({ path, cardinality })) })

const PATTERNS: Record<string, { page: string; set: string; uses: string[]; placed: string[]; drawn: Record<string, string>; anatomy: Obj[] }> = {
  checkpoint: {
    page: "Checkpoint", set: "Checkpoint", uses: [C("marker"), C("button")],
    placed: ["Button", "MarkerContent"],
    drawn: { "before > line": C("marker"), "after > line": C("marker") },
    anatomy: [at("region.marker", [["before", "line"], ["after", "line"]], "1"), at("region.label", [["children", "MarkerContent"]], "1"), at("region.action", [["children", "Button (restore)"]], "0..1")],
  },
  confirmation: {
    page: "Confirmation", set: "Confirmation", uses: [C("item"), C("button")],
    placed: ["Button", "ItemActions", "ItemContent", "ItemMedia"],
    drawn: { "": C("item") },
    anatomy: [at("region.item", [[]], "1"), at("region.media", [["children", "ItemMedia"]], "1"), at("region.content", [["children", "ItemContent"]], "1"), at("region.actions", [["children", "ItemActions"]], "1")],
  },
}
const snapshot = (set: string) => json(`evidence/figma/patterns/${set.toLowerCase()}.snapshot.json`) as Obj
const contract = (slug: string) => json(`contracts/patterns/ai/${slug}.json`) as Obj

// Paths of the frames each variant draws itself, with their paints ("" is the variant root).
function drawn(v: Obj): Record<string, string[]> {
  const out: Record<string, string[]> = v.root.paints ? { "": v.root.paints } : {}
  const walk = (nodes: Obj[], path: string[]) => {
    for (const n of nodes) {
      if (n.set) continue
      if (n.paints) out[[...path, n.name].join(" > ")] = n.paints
      walk(n.children ?? [], [...path, n.name])
    }
  }
  walk(v.children, [])
  return out
}

describe.each(Object.entries(PATTERNS))("%s", (slug, p) => {
  const id = `sg.pattern.ai.${slug}`

  it("is a 6g-3 pattern in the inventory, re-identified from its AI Elements entry, with a contract composing only onboarded components", () => {
    const e = (json("inventory/classification.json").entries as Obj[]).find((x) => x.id === id)!
    expect([e.kind, e.batch, e.figma, e.upstream]).toEqual(["pattern", "6g-3", { page: p.page }, { source: "ai-elements", name: slug }])
    const c = contract(slug)
    expect([c.kind, c.status, c.uses.map((u: Obj) => u.contract), c.contexts, c.tokenBindings, c.required, c.provenance.class]).toEqual(["pattern", "published", p.uses, ["sg.config.axis.direction"], [], [], "upstream-derived"])
    expect(Object.keys(c)).not.toContain("states")
    for (const u of c.uses as Obj[]) expect(json(`contracts/components/${u.contract.slice("sg.component.".length)}.json`).version).toMatch(/^0\.1\.\d+$/)
    expect((c.regions as Obj[]).map((r) => r.id)).toEqual(p.anatomy.map((a) => a.part))
  })

  it("captures its page's only set with every variant (the cartesian product)", () => {
    const s = snapshot(p.set)
    expect([s.snapshotKind, s.componentSet.name, s.variants.length, s.completeness.cartesian]).toEqual(["composition", p.set, s.completeness.expected, true])
    expect((json("evidence/figma/inventory.pages.json") as Obj)[p.page].sets.map((x: unknown[]) => [x[0], x[1]])).toEqual([[p.set, s.variants.length]])
  })

  it("draws only frames that depict a component it uses, with that component's tokens, in every variant", () => {
    for (const v of snapshot(p.set).variants as Obj[]) {
      const frames = drawn(v)
      expect(Object.keys(frames).sort()).toEqual(Object.keys(p.drawn).sort())
      for (const [path, paints] of Object.entries(frames)) expect(drawnIdentity(paints, owners()), `${path}: ${paints}`).toBe(p.drawn[path])
    }
  })

  it("places only sets whose identity is a contract it uses, and its region mapping holds in every variant", () => {
    const s = snapshot(p.set)
    expect(compositionProblems(contract(slug), s, identities(), p.anatomy, new Set(), owners())).toEqual([])
    expect([...new Set((s.variants as Obj[]).flatMap((v) => placedInstances(v.children).map((i) => i.set)))].sort()).toEqual(p.placed)
  })
})

const BINDING = "bindings/figma/shadgentic-library-patterns.json"
const REVIEW = "https://github.com/matmac/shadgentic/pull/101#pullrequestreview-6262091818"

describe("Figma bindings (approved in the #101 review)", () => {
  const entries = (json(BINDING).components as Obj[]).filter((c) => c.use.contract.slice("sg.pattern.ai.".length) in PATTERNS)

  it("bind the set of each page, with the region mapping the evidence checks, the drawn roots and the snapshot's identifiers", () => {
    expect(entries.map((e) => `${e.use.contract} ${e.set.name}`)).toEqual(Object.entries(PATTERNS).map(([slug, p]) => `sg.pattern.ai.${slug} ${p.set}`))
    for (const e of entries) {
      const p = PATTERNS[e.use.contract.slice("sg.pattern.ai.".length)]!
      const s = snapshot(e.set.name)
      expect([e.private.nodeId, e.private.setKey]).toEqual([s.componentSet.private.nodeId, s.componentSet.private.key])
      expect((e.anatomy as Obj[]).map((a) => ({ part: a.part, representations: a.representations.map((r: Obj) => ({ path: r.path, cardinality: r.cardinality })) }))).toEqual(p.anatomy)
      const digest = `sha256:${createHash("sha256").update(readFileSync(join(root, `evidence/figma/patterns/${e.set.name.toLowerCase()}.snapshot.json`))).digest("hex")}`
      for (const a of e.anatomy as Obj[]) expect([a.verification.status, a.verification.evidence.digest]).toEqual(["verified", digest])
    }
  })

  it("map only dir, to the direction context, and declare every other property Figma-only under an approved deviation", () => {
    for (const e of entries) {
      expect((e.properties as Obj[]).map((p) => [p.figma.name, p.target])).toEqual([["dir", { context: "sg.config.axis.direction" }]])
      const props = Object.entries(snapshot(e.set.name).componentSet.properties as Obj).filter(([k, v]) => (v.type === "VARIANT" || v.type === "BOOLEAN") && k !== "dir").map(([k]) => k.split("#")[0])
      expect((e.platformOnly as Obj[]).map((po) => po.property).sort()).toEqual(props.sort())
      for (const d of e.deviations as Obj[]) expect([d.kind, d.status, d.approval]).toEqual(["extension", "approved", { by: "github:matmac", at: "2026-12-09", evidence: { kind: "pull-request-review", url: REVIEW } }])
    }
    expect(entries.flatMap((e) => (e.deviations as Obj[]).map((d) => d.id)).sort()).toEqual(["dev.checkpoint-restorable-depiction", "dev.checkpoint-show-icon-depiction"])
  })
})

describe("drawn roots (S6-100)", () => {
  it("identify a frame only by one component's token namespace: unbound, mixed or shared namespaces identify none", () => {
    const o = owners()
    expect([o.get("marker"), o.get("item")]).toEqual([C("marker"), C("item")])
    expect(drawnIdentity(["item/border"], o)).toBe(C("item"))
    expect(drawnIdentity(["item/border", "marker/line"], o)).toBeUndefined()
    expect(drawnIdentity(["unbound:SOLID"], o)).toBeUndefined()
    expect(drawnIdentity(["background"], o)).toBeUndefined()
    // menu and toggle are each shared by several components.
    expect([o.has("menu"), o.has("toggle")]).toEqual([false, false])
  })

  it("fail closed: without token owners, a drawn frame is a problem; a drawn component the pattern does not use is a problem", () => {
    expect(compositionProblems(contract("checkpoint"), snapshot("Checkpoint"), identities()).some((x) => x.includes("draws marker/line itself, which no composed component's tokens account for"))).toBe(true)
    const noMarker = { ...contract("checkpoint"), uses: [{ contract: C("button"), range: "~0.1.0" }] }
    expect(compositionProblems(noMarker, snapshot("Checkpoint"), identities(), [], new Set(), owners()).some((x) => x.includes("depicts sg.component.marker, which the pattern does not use"))).toBe(true)
  })

  it("give ItemActions, a standalone part classified but not bound (DSC-040), Item's identity from the inventory", () => {
    expect(bound().has("ItemActions")).toBe(false)
    expect(identities().get("ItemActions")).toBe(C("item"))
  })

  it("leave earlier snapshots unaffected: none records paints", () => {
    for (const set of ["MessageTurn", "Chat", "Plan", "Sources"]) expect(JSON.stringify(snapshot(set))).not.toContain('"paints"')
  })
})

describe("records", () => {
  it("record DSC-184: the hand-drawn roots of Checkpoint and Confirmation", () => {
    const dsc = (json("inventory/classification.json").discrepancies as Obj[]).find((d) => d.id === "DSC-184")!
    expect([dsc.entities, dsc.status]).toEqual([["sg.pattern.ai.checkpoint", "sg.pattern.ai.confirmation"], "open"])
  })

  it("keep the AI Elements code identities unused, and the 6g-3b items outside 6g-3a", () => {
    const entries = json("inventory/classification.json").entries as Obj[]
    const ids = new Set(entries.map((e) => e.id))
    for (const slug of ["checkpoint", "confirmation"]) expect(ids.has(`sg.component.ai.${slug}`)).toBe(false)
    for (const slug of ["context", "file-tree", "inline-citation", "stack-trace", "suggestion"]) expect(entries.find((e) => e.id === `sg.component.ai.${slug}` || e.id === `sg.pattern.ai.${slug}`)!.batch).not.toBe("6g-3a")
  })
})
