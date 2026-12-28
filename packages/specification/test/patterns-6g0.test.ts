// Sources (Step 6g-0): the first pattern contract, and the composition evidence that proves the
// pattern pipeline on it. The library draws Sources as a Trace composition with no component of its
// own (ADR S6-95); the evidence checks the committed composition snapshot against the contract.

import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { compositionProblems, placedInstances } from "../src/pattern-composition.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const ID = "sg.pattern.ai.sources"
const pattern = () => json("contracts/patterns/ai/sources.json") as Obj
const snapshot = () => json("evidence/figma/patterns/sources.snapshot.json") as Obj
const setContracts = () => new Map((json("bindings/figma/shadgentic-library.json").components as Obj[]).map((c) => [c.set.name as string, c.use.contract as string]))
const clone = <T>(x: T): T => structuredClone(x)
const binding = () => json("bindings/figma/shadgentic-library-patterns.json") as Obj
const entry = () => (binding().components as Obj[]).find((c) => c.use.contract === ID)!
const ANATOMY = () => entry().anatomy as Obj[]

describe("identity and contract", () => {
  it("re-identifies the Sources inventory entry as a pattern in 6g-0, keeping its Figma page and upstream reference", () => {
    const entries = json("inventory/classification.json").entries as Obj[]
    expect(entries.some((e) => e.id === "sg.component.ai.sources")).toBe(false)
    const e = entries.find((x) => x.id === ID)!
    expect([e.kind, e.batch, e.figma, e.upstream]).toEqual(["pattern", "6g-0", { page: "Sources" }, { source: "ai-elements", name: "sources" }])
  })

  it("composes Trace only: two regions accepting Trace, the direction context, and no tokens of its own", () => {
    const p = pattern()
    const trace = json("contracts/components/trace.json") as Obj
    expect([p.kind, p.status, p.uses, p.contexts, p.tokenBindings, p.required]).toEqual(["pattern", "published", [{ contract: "sg.component.trace", range: "~0.1.0" }], ["sg.config.axis.direction"], [], []])
    expect(trace.version).toMatch(/^0\.1\.\d+$/)
    expect((p.regions as Obj[]).map((r) => `${r.id}:${r.cardinality}:${r.accepts.join("|")}`)).toEqual(["region.trigger:1:sg.component.trace", "region.sources:1:sg.component.trace"])
  })
})

describe("Figma composition evidence", () => {
  it("captures every variant of the Sources set: open by dir, cartesian", () => {
    const s = snapshot()
    expect([s.snapshotKind, s.componentSet.name, s.completeness]).toEqual(["composition", "Sources", { variants: 4, expected: 4, cartesian: true }])
    expect((s.variants as Obj[]).map((v) => `${v.props.open}/${v.props.dir}`).sort()).toEqual(["false/ltr", "false/rtl", "true/ltr", "true/rtl"])
    expect(s.componentSet.description).toContain("has no component of its own in code: Trace > TraceCollapsible")
  })

  it("places only instances of sets bound to Trace: a collapsible, and when open a Trace of three source lines", () => {
    const placed = (open: string) => (snapshot().variants as Obj[]).filter((v) => v.props.open === open).map((v) => placedInstances(v.children).map((i) => i.set))
    for (const sets of placed("true")) expect(sets).toEqual(["TraceCollapsible", "Trace", "TraceLine", "TraceLine", "TraceLine"])
    for (const sets of placed("false")) expect(sets).toEqual(["TraceCollapsible"])
    expect(new Set([...setContracts()].filter(([set]) => ["TraceCollapsible", "Trace", "TraceLine"].includes(set)).map(([, c]) => c))).toEqual(new Set(["sg.component.trace"]))
  })

  it("conforms to the contract, with the bound region mapping holding in every variant", () => {
    expect(compositionProblems(pattern(), snapshot(), setContracts(), ANATOMY())).toEqual([])
  })

  it("detects a placed component the pattern does not use, an unbound set, a missing region and a region drawing another contract", () => {
    const withSlot = (set: string) => {
      const s = clone(snapshot())
      s.variants[0].children[0].children[1].children[0].children[0].children[0].children[0].children.push({ name: set, set })
      return s
    }
    expect(compositionProblems(pattern(), withSlot("CodeBlock"), setContracts())).toEqual(["open=true, dir=ltr: TraceCollapsible > TraceCollapsibleContent > inner > children > Trace > children > CodeBlock draws sg.component.code-block, which the pattern does not use."])
    expect(compositionProblems(pattern(), withSlot("Unbound"), setContracts())).toEqual(['open=true, dir=ltr: TraceCollapsible > TraceCollapsibleContent > inner > children > Trace > children > Unbound is an instance of "Unbound", which no binding maps to a contract.'])
    const moved = [{ ...ANATOMY()[0]!, representations: [{ path: ["TraceCollapsible", "Nope"], cardinality: "1" }] }]
    expect(compositionProblems(pattern(), snapshot(), setContracts(), moved)).toHaveLength(4)
    const other = new Map(setContracts()).set("TraceCollapsibleTrigger", "sg.component.collapsible")
    expect(compositionProblems(pattern(), snapshot(), other, ANATOMY())).toHaveLength(4)
  })
})

describe("platforms", () => {
  it("binds the Sources set in the pattern binding document only: no code binding, no component binding entry", () => {
    for (const path of ["bindings/code/website.json", "bindings/figma/shadgentic-library.json"]) {
      expect((json(path).components as Obj[]).some((c) => c.use.contract === ID)).toBe(false)
    }
    const b = binding()
    expect([b.schemaVersion, b.id, b.library.private.fileKey]).toEqual(["0.1.4", "sg.binding.figma.shadgentic-library-patterns", "7anL45Tfh1VffRP6bfYAEl"])
    const e = entry()
    const s = snapshot()
    expect([e.set.name, e.private.nodeId, e.private.setKey]).toEqual([s.componentSet.name, s.componentSet.private.nodeId, s.componentSet.private.key])
    const digest = `sha256:${createHash("sha256").update(readFileSync(join(root, "evidence/figma/patterns/sources.snapshot.json"))).digest("hex")}`
    expect(ANATOMY().map((a) => [a.part, a.verification])).toEqual([
      ["region.trigger", { status: "verified", evidence: { kind: "snapshot", digest } }],
      ["region.sources", { status: "verified", evidence: { kind: "snapshot", digest } }],
    ])
  })

  it("maps dir to the direction context and declares open Figma-only under the approved deviation, with no canonical mapping (DSC-182)", () => {
    const e = entry()
    expect((e.properties as Obj[]).map((p) => [p.figma.name, p.target])).toEqual([["dir", { context: "sg.config.axis.direction" }]])
    expect(e.platformOnly).toEqual([{ property: "open", reason: expect.any(String), deviation: "dev.sources-open-depiction" }])
    const dev = (e.deviations as Obj[]).find((d) => d.id === "dev.sources-open-depiction")!
    expect([dev.kind, dev.ref, dev.status, dev.approval]).toEqual([
      "extension",
      "region.sources",
      "approved",
      { by: "github:matmac", at: "2026-12-08", evidence: { kind: "pull-request-review", url: "https://github.com/matmac/shadgentic/pull/95#pullrequestreview-6247488139" } },
    ])
    expect(Object.keys(pattern())).not.toContain("states")
    const dsc = (json("inventory/classification.json").discrepancies as Obj[]).find((d) => d.id === "DSC-182")!
    expect([dsc.entities, dsc.status]).toEqual([[ID], "resolved"])
  })
})
