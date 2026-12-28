// Trace compositions (Step 6g-1): nine pattern contracts over the 6g-0 pipeline. The library draws
// each as a Trace composition with no component of its own (ADR S6-95); the evidence checks every
// variant of each committed composition snapshot against its contract and region mapping.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { compositionProblems, CONTENT_SAMPLE_SETS, placedInstances } from "../src/pattern-composition.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const TRACE = "sg.component.trace"
const CODE = "sg.component.code-block"
const setContracts = () => new Map((json("bindings/figma/shadgentic-library.json").components as Obj[]).map((c) => [c.set.name as string, c.use.contract as string]))

const TRIGGER = ["TraceCollapsible", "TraceCollapsibleTrigger"]
const CONTENT = ["TraceCollapsible", "TraceCollapsibleContent"]
const TRACE_IN = [...CONTENT, "inner", "children", "Trace"]
const CODE_IN = [...CONTENT, "inner", "children", "CodeBlock"]
const at = (part: string, path: string[], cardinality: string) => ({ part, representations: [{ path, cardinality }] })

// Per pattern: the page, its sets with their region mapping (as bound in the pattern binding
// document, checked equal below), the contracts it uses, the sets it places and the upstream item.
const PATTERNS: Record<string, { page: string; upstream: string | null; uses: string[]; placed: string[]; sets: Record<string, Obj[]> }> = {
  "chain-of-thought": { page: "Chain of Thought", upstream: "chain-of-thought", uses: [TRACE], placed: ["Trace", "TraceCollapsible", "TraceLine"], sets: { ChainOfThought: [at("region.trigger", TRIGGER, "1"), at("region.steps", TRACE_IN, "0..1")] } },
  plan: { page: "Plan", upstream: "plan", uses: [TRACE], placed: ["Trace", "TraceCollapsible", "TraceLine"], sets: { Plan: [at("region.trigger", TRIGGER, "1"), at("region.steps", TRACE_IN, "0..1")] } },
  queue: { page: "Queue", upstream: "queue", uses: [TRACE], placed: ["Trace", "TraceCollapsible", "TraceLine"], sets: { Queue: [at("region.sections", ["children", "Trace"], "1")], QueueSection: [at("region.section", ["TraceCollapsible"], "1"), at("region.items", TRACE_IN, "0..1")] } },
  reasoning: { page: "Reasoning", upstream: "reasoning", uses: [TRACE], placed: ["TraceCollapsible"], sets: { Reasoning: [at("region.trigger", TRIGGER, "1"), at("region.content", CONTENT, "0..1")] } },
  task: { page: "Task", upstream: "task", uses: [TRACE], placed: ["Trace", "TraceCollapsible", "TraceLine"], sets: { Task: [at("region.trigger", TRIGGER, "1"), at("region.items", TRACE_IN, "0..1")] } },
  terminal: { page: "Terminal", upstream: "terminal", uses: [TRACE, CODE], placed: ["CodeBlock", "CodeBlockLine", "TraceCollapsible"], sets: { Terminal: [at("region.trigger", TRIGGER, "1"), at("region.output", CODE_IN, "0..1")] } },
  "test-results": { page: "Test Results", upstream: "test-results", uses: [TRACE, CODE], placed: ["CodeBlock", "CodeBlockLine", "Trace", "TraceCollapsible", "TraceLine"], sets: { "Test Results": [at("region.trigger", TRIGGER, "1"), at("region.results", TRACE_IN, "0..1")] } },
  tool: { page: "Tool", upstream: "tool", uses: [TRACE, CODE], placed: ["CodeBlock", "CodeBlockLine", "TraceCollapsible"], sets: { Tool: [at("region.trigger", TRIGGER, "1"), at("region.output", CODE_IN, "0..1")] } },
  subagent: { page: "Subagent", upstream: null, uses: [TRACE], placed: ["Trace", "TraceCollapsible", "TraceLine"], sets: { Subagent: [at("region.trigger", TRIGGER, "1"), at("region.content", CONTENT, "0..1")] } },
}
const snapshot = (set: string) => json(`evidence/figma/patterns/${set.toLowerCase().replace(/ /g, "")}.snapshot.json`) as Obj
const contract = (slug: string) => json(`contracts/patterns/ai/${slug}.json`) as Obj

describe.each(Object.entries(PATTERNS))("%s", (slug, p) => {
  const id = `sg.pattern.ai.${slug}`
  const own = new Set(Object.keys(p.sets))

  it("is a 6g-1 pattern in the inventory, with its page and upstream reference, and a contract composing only onboarded components", () => {
    const e = (json("inventory/classification.json").entries as Obj[]).find((x) => x.id === id)!
    expect([e.kind, e.batch, e.figma, e.upstream]).toEqual(["pattern", "6g-1", { page: p.page }, p.upstream ? { source: "ai-elements", name: p.upstream } : null])
    const c = contract(slug)
    expect([c.kind, c.status, c.uses.map((u: Obj) => u.contract), c.contexts, c.tokenBindings, c.required]).toEqual(["pattern", "published", p.uses, ["sg.config.axis.direction"], [], []])
    expect(Object.keys(c)).not.toContain("states")
    for (const u of c.uses as Obj[]) expect(json(`contracts/components/${u.contract.slice("sg.component.".length)}.json`).version).toMatch(/^0\.1\.\d+$/)
    expect(c.provenance.class).toBe(p.upstream ? "upstream-derived" : "original")
  })

  it("captures every set of its page, with each set's variants", () => {
    const pages = json("evidence/figma/inventory.pages.json") as Obj
    expect(pages[p.page].sets.map((s: unknown[]) => s[0]).sort()).toEqual(Object.keys(p.sets).sort())
    for (const set of Object.keys(p.sets)) {
      const s = snapshot(set)
      expect([s.snapshotKind, s.componentSet.name, s.variants.length]).toEqual(["composition", set, s.completeness.variants])
      expect(pages[p.page].sets.find((x: unknown[]) => x[0] === set)[1]).toBe(s.variants.length)
    }
  })

  it("places only sets bound to the contracts it uses, and its region mapping holds in every variant", () => {
    const sets = setContracts()
    for (const [set, anatomy] of Object.entries(p.sets)) {
      const s = snapshot(set)
      expect(compositionProblems(contract(slug), s, sets, anatomy, own)).toEqual([])
      const placed = new Set((s.variants as Obj[]).flatMap((v) => placedInstances(v.children, [], own).map((i) => i.set)))
      expect([...placed].every((x) => p.placed.includes(x))).toBe(true)
    }
    const all = new Set(Object.keys(p.sets).flatMap((set) => (snapshot(set).variants as Obj[]).flatMap((v) => placedInstances(v.children, [], own).map((i) => i.set))))
    expect([...all].sort()).toEqual(p.placed)
  })
})

const BINDING = "bindings/figma/shadgentic-library-patterns.json"
const REVIEW = "https://github.com/matmac/shadgentic/pull/97#pullrequestreview-6249372896"

describe("Figma bindings (approved in the #97 review)", () => {
  const entries = (json(BINDING).components as Obj[]).filter((c) => c.use.contract.slice("sg.pattern.ai.".length) in PATTERNS)

  it("bind every set of the nine pages, with the region mapping the evidence checks and the snapshot's identifiers", () => {
    expect(entries.map((e) => `${e.use.contract} ${e.set.name}`).sort()).toEqual(Object.entries(PATTERNS).flatMap(([slug, p]) => Object.keys(p.sets).map((s) => `sg.pattern.ai.${slug} ${s}`)).sort())
    for (const e of entries) {
      const slug = e.use.contract.slice("sg.pattern.ai.".length)
      const s = snapshot(e.set.name)
      expect([e.private.nodeId, e.private.setKey]).toEqual([s.componentSet.private.nodeId, s.componentSet.private.key])
      expect((e.anatomy as Obj[]).map((a) => ({ part: a.part, representations: a.representations.map((r: Obj) => ({ path: r.path, cardinality: r.cardinality })) }))).toEqual(PATTERNS[slug]!.sets[e.set.name])
      for (const a of e.anatomy as Obj[]) expect(a.verification.status).toBe("verified")
    }
  })

  it("map only dir, to the direction context, and declare every other variant property Figma-only under an approved deviation", () => {
    for (const e of entries) {
      expect((e.properties as Obj[]).map((p) => [p.figma.name, p.target])).toEqual([["dir", { context: "sg.config.axis.direction" }]])
      const variantProps = Object.entries(snapshot(e.set.name).componentSet.properties as Obj).filter(([k, v]) => v.type === "VARIANT" && k !== "dir").map(([k]) => k)
      expect((e.platformOnly as Obj[]).map((po) => po.property).sort()).toEqual(variantProps.sort())
      for (const d of e.deviations as Obj[]) expect([d.kind, d.status, d.approval]).toEqual(["extension", "approved", { by: "github:matmac", at: "2026-12-08", evidence: { kind: "pull-request-review", url: REVIEW } }])
    }
    expect(entries.flatMap((e) => e.deviations)).toHaveLength(19)
  })
})

describe("composition rules (Step 6g-1)", () => {
  it("count Markdown in Reasoning and Subagent as a content sample (DSC-007), never as a placed component", () => {
    expect([...CONTENT_SAMPLE_SETS.keys()]).toEqual(["Markdown"])
    const s = snapshot("Reasoning")
    const v = (s.variants as Obj[]).find((x) => x.props.open === "true" && x.props.status === "done" && x.props.dir === "ltr")!
    expect(JSON.stringify(v.children)).toContain('"set":"Markdown"')
    expect(placedInstances(v.children).map((i) => i.set)).toEqual(["TraceCollapsible"])
  })

  it("look into the pattern's own sets (Queue's QueueSection), and flag them when not declared own", () => {
    const q = snapshot("Queue")
    expect(compositionProblems(contract("queue"), q, setContracts(), [], new Set(["Queue", "QueueSection"]))).toEqual([])
    expect(compositionProblems(contract("queue"), q, setContracts()).some((x) => x.includes('is an instance of "QueueSection", which no binding maps to a contract'))).toBe(true)
  })

  it("detect a region that draws another contract and a component the pattern does not use", () => {
    const sets = new Map(setContracts()).set("TraceCollapsibleTrigger", "sg.component.collapsible")
    expect(compositionProblems(contract("plan"), snapshot("Plan"), sets, PATTERNS.plan!.sets.Plan).length).toBeGreaterThan(0)
    expect(compositionProblems(contract("chain-of-thought"), snapshot("Terminal"), setContracts()).some((x) => x.includes("draws sg.component.code-block, which the pattern does not use"))).toBe(true)
  })
})

describe("records", () => {
  it("resolve DSC-008: Subagent is mapped to its pattern and no Figma page stays unresolved for it", () => {
    const c = json("inventory/classification.json") as Obj
    const dsc = (c.discrepancies as Obj[]).find((d) => d.id === "DSC-008")!
    expect([dsc.entities, dsc.status]).toEqual([["sg.pattern.ai.subagent"], "resolved"])
    expect(c.unresolvedFigmaPages).not.toHaveProperty("Subagent")
  })

  it("keep the AI Elements code identities unused: no sg.component.ai entry for the nine pages", () => {
    const ids = new Set((json("inventory/classification.json").entries as Obj[]).map((e) => e.id))
    for (const slug of Object.keys(PATTERNS)) expect(ids.has(`sg.component.ai.${slug}`)).toBe(false)
  })
})
