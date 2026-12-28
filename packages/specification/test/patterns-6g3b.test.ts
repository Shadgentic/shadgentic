// Compositions with their own parts (Step 6g-3b, ADR S6-101): Context, Inline Citation, Stack Trace,
// Suggestion and File Tree. Each pattern's Figma page draws its sets from house components and from
// elements the pattern owns; a pattern-owned part's layer shows only the tokens its token bindings
// name, a depicting part draws the component it depicts, and a scrolling part may draw its edge fade.
// The evidence checks every variant of every set against the contract and its region and part
// mapping, and that the parts' bound tokens and the tokens Figma shows are the same.

import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { compositionIdentities, compositionProblems, libraryVariables, partObservations, placedInstances, tokenOwners } from "../src/pattern-composition.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const C = (n: string) => `sg.component.${n}`
const library = () => json("bindings/figma/shadgentic-library.json") as Obj
const inventory = () => json("inventory/inventory.json").entries as Obj[]
const identities = () => compositionIdentities(new Map((library().components as Obj[]).map((c) => [c.set.name as string, c.use.contract as string])), inventory())
const owners = () => tokenOwners(inventory())
const variables = () => libraryVariables(library())
const at = (part: string, paths: string[][], cardinality = "1") => ({ part, representations: paths.map((path) => ({ path, cardinality })) })
const TRIG = ["trigger", "HoverCardTrigger"]
const CONT = ["content", "HoverCardContent"]
const TC = ["TraceCollapsible", "TraceCollapsibleContent"]

// Per pattern: the page, the contracts it uses, the sets it places and each set's mapping.
const PATTERNS: Record<string, { page: string; uses: string[]; placed: string[]; sets: Record<string, Obj[]> }> = {
  context: {
    page: "Context", uses: [C("hover-card"), C("button"), C("progress")], placed: ["Button", "HoverCardContent", "HoverCardTrigger", "Progress"],
    sets: {
      Context: [at("region.trigger", [TRIG]), at("region.summary", [[...TRIG, "children", "Button"]]), at("region.content", [CONT], "0..1"), at("region.meter", [[...CONT, "children", "Progress"]], "0..1"), at("part.usage", [[...CONT, "children", "flex-col gap-1", "ContextUsage"]], "0..1")],
      ContextUsage: [at("part.usage", [[]]), at("part.usage-label", [["label"]]), at("part.usage-value", [["value"]])],
    },
  },
  "inline-citation": {
    page: "Inline Citation", uses: [C("hover-card"), C("button")], placed: ["Button", "HoverCardContent", "HoverCardTrigger"],
    sets: {
      InlineCitation: [at("region.trigger", [TRIG]), at("region.citation", [[...TRIG, "children", "Button"]]), at("region.content", [CONT], "0..1"), at("part.source", [[...CONT, "children", "InlineCitationSource"]], "0..1")],
      InlineCitationSource: [at("part.source", [[]]), at("part.title", [["title"]]), at("part.description", [["description"]], "0..1"), at("part.link", [["link"]])],
    },
  },
  "stack-trace": {
    page: "Stack Trace", uses: [C("trace")], placed: ["Trace", "TraceCollapsible", "TraceLine"],
    sets: {
      StackTrace: [at("region.trigger", [["TraceCollapsible", "TraceCollapsibleTrigger"]]), at("region.content", [TC], "0..1"), at("region.app-frames", [[...TC, "inner", "children", "Trace"]], "0..1"), at("region.framework", [[...TC, "inner", "children", "Trace", "children", "TraceCollapsible"]], "0..1"), at("part.error", [[...TC, "inner", "children", "StackTraceError"]], "0..1")],
      StackTraceError: [at("part.error", [["text"]])],
      StackTraceFrame: [at("part.frame", [["text"]])],
      StackTraceFrameList: [at("part.frames", [[], ["children"]]), at("part.frame", [["children", "StackTraceFrame"]])],
    },
  },
  suggestion: {
    page: "Suggestion", uses: [C("button")], placed: ["Button"],
    sets: {
      Suggestions: [at("part.row", [[], ["children"]]), at("region.items", [["children", "Suggestion", "Button"]])],
      Suggestion: [at("region.items", [["Button"]])],
    },
  },
  "file-tree": {
    page: "File Tree", uses: [C("collapsible"), C("button")], placed: ["Button"],
    sets: {
      FileTree: [at("part.folder", [["children", "FileTreeFolder"]])],
      FileTreeFolder: [at("part.folder", [[]]), at("part.folder-trigger", [["FileTreeFolderTrigger"]]), at("region.files", [["children", "FileTreeFile", "Button"]], "0..1")],
      FileTreeFile: [at("region.files", [["Button"]])],
    },
  },
}
const snapshot = (set: string) => json(`evidence/figma/patterns/${set.toLowerCase()}.snapshot.json`) as Obj
const contract = (slug: string) => json(`contracts/patterns/ai/${slug}.json`) as Obj

describe.each(Object.entries(PATTERNS))("%s", (slug, p) => {
  const id = `sg.pattern.ai.${slug}`
  const own = new Set(Object.keys(p.sets))

  it("is a 6g-3 pattern re-identified from its AI Elements entry, with parts at schemaVersion 0.1.1 and no state", () => {
    const e = (json("inventory/classification.json").entries as Obj[]).find((x) => x.id === id)!
    expect([e.kind, e.batch, e.figma, e.upstream]).toEqual(["pattern", "6g-3", { page: p.page }, { source: "ai-elements", name: slug }])
    const c = contract(slug)
    expect([c.schemaVersion, c.kind, c.status, c.uses.map((u: Obj) => u.contract), c.contexts, c.provenance.class]).toEqual(["0.1.1", "pattern", "published", p.uses, ["sg.config.axis.direction"], "upstream-derived"])
    expect(Object.keys(c)).not.toContain("states")
    expect((c.parts as Obj[]).length).toBeGreaterThan(0)
    for (const u of c.uses as Obj[]) expect(json(`contracts/components/${u.contract.slice("sg.component.".length)}.json`).version).toMatch(/^0\.1\.\d+$/)
    expect(json("inventory/classification.json").entries.some((x: Obj) => x.id === `sg.component.ai.${slug}`)).toBe(false)
  })

  it("captures every set of its page with every variant (the cartesian product)", () => {
    const pages = json("evidence/figma/inventory.pages.json") as Obj
    expect(pages[p.page].sets.map((s: unknown[]) => s[0]).sort()).toEqual([...own].sort())
    for (const set of own) {
      const s = snapshot(set)
      expect([s.snapshotKind, s.componentSet.name, s.variants.length, s.completeness.cartesian]).toEqual(["composition", set, s.completeness.expected, true])
      expect(pages[p.page].sets.find((x: unknown[]) => x[0] === set)[1]).toBe(s.variants.length)
    }
  })

  it("composes only the contracts it uses, its mapping holds in every variant, and its parts show only their bound tokens", () => {
    const observed = new Set<string>()
    const placed = new Set<string>()
    for (const [set, anatomy] of Object.entries(p.sets)) {
      expect(compositionProblems(contract(slug), snapshot(set), identities(), anatomy, own, owners(), variables(), observed), set).toEqual([])
      for (const v of snapshot(set).variants as Obj[]) for (const i of placedInstances(v.children, [], own)) placed.add(i.set)
    }
    // Folders and their rows depict Collapsible and Button; their content is not placed by the pattern.
    for (const x of p.placed) expect(placed.has(x), x).toBe(true)
    // Every token a part binds is shown by its Figma layer in some variant, and nothing else is.
    const bound = (contract(slug).tokenBindings as Obj[]).map((b) => `${b.part} ${b.property} ${b.token}`).sort()
    expect([...observed].sort()).toEqual(bound)
  })
})

const BINDING = "bindings/figma/shadgentic-library-patterns.json"
const REVIEW = "https://github.com/matmac/shadgentic/pull/104#pullrequestreview-6265354021"

describe("Figma bindings (approved in the #104 review)", () => {
  const entries = (json(BINDING).components as Obj[]).filter((c) => c.use.contract.slice("sg.pattern.ai.".length) in PATTERNS)

  it("bind every set of the five pages, with the mapping the evidence checks, the snapshot's identifiers and digest", () => {
    expect(entries.map((e) => `${e.use.contract} ${e.set.name}`).sort()).toEqual(Object.entries(PATTERNS).flatMap(([slug, p]) => Object.keys(p.sets).map((s) => `sg.pattern.ai.${slug} ${s}`)).sort())
    for (const e of entries) {
      const p = PATTERNS[e.use.contract.slice("sg.pattern.ai.".length)]!
      const s = snapshot(e.set.name)
      expect([e.private.nodeId, e.private.setKey]).toEqual([s.componentSet.private.nodeId, s.componentSet.private.key])
      expect((e.anatomy as Obj[]).map((a) => ({ part: a.part, representations: a.representations.map((r: Obj) => ({ path: r.path, cardinality: r.cardinality })) }))).toEqual(p.sets[e.set.name])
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
    expect(entries.flatMap((e) => (e.deviations as Obj[]).map((d) => d.id)).sort()).toEqual(["dev.context-open-depiction", "dev.filetreefile-selected-depiction", "dev.filetreefolder-open-depiction", "dev.inlinecitation-open-depiction", "dev.inlinecitationsource-show-description-depiction", "dev.stacktrace-open-depiction", "dev.suggestions-overflow-depiction"])
  })
})

describe("pattern-owned parts in the evidence (ADR S6-101)", () => {
  const stack = () => contract("stack-trace")
  const frames = PATTERNS["stack-trace"]!.sets.StackTraceFrameList!
  const own = new Set(Object.keys(PATTERNS["stack-trace"]!.sets))

  it("fail when a part's layer shows a token the part does not bind, or a variable no token stands for", () => {
    const c = { ...stack(), tokenBindings: (stack().tokenBindings as Obj[]).filter((b) => b.id !== "binding.frames-background-color") }
    expect(compositionProblems(c, snapshot("StackTraceFrameList"), identities(), frames, own, owners(), variables()).some((x) => x.includes("part.frames: background-color shows sg.token.semantic.muted, which the part does not bind"))).toBe(true)
    const part = (stack().parts as Obj[]).find((x) => x.id === "part.frame")!
    expect(partObservations(part, { name: "text", type: "TEXT", vars: { fills: "Mode::no-such-variable" } }, stack().tokenBindings, variables()).problems).toEqual(["part.frame: fills uses Mode::no-such-variable, which the library binds to no token."])
    expect(partObservations(part, { name: "text", type: "TEXT", vars: { opacity: "Primitives::opacity/50" } }, stack().tokenBindings, variables()).problems[0]).toMatch(/a field no style property represents/)
  })

  it("leave mono type unbound (decision P5): font family is not checked", () => {
    const part = (stack().parts as Obj[]).find((x) => x.id === "part.error")!
    expect(partObservations(part, { name: "text", type: "TEXT", vars: { fontFamily: "Primitives::font-family/geist-mono" } }, stack().tokenBindings, variables())).toEqual({ observed: [], problems: [] })
  })

  it("accept a scrolling part's fade only as its own child shape, and fail on the same shape elsewhere", () => {
    const sug = contract("suggestion")
    const sets = PATTERNS.suggestion!.sets
    const ownS = new Set(Object.keys(sets))
    expect(compositionProblems(sug, snapshot("Suggestions"), identities(), sets.Suggestions, ownS, owners(), variables())).toEqual([])
    const noOverflow = { ...sug, parts: (sug.parts as Obj[]).map((x) => ({ ...x, overflow: undefined })) }
    expect(compositionProblems(noOverflow, snapshot("Suggestions"), identities(), sets.Suggestions, ownS, owners(), variables()).some((x) => x.includes("scroll-fade draws unbound:GRADIENT_LINEAR itself"))).toBe(true)
  })

  it("check a depicting part structurally: its layer paints nothing, and its content is the depicted component's", () => {
    const tree = contract("file-tree")
    const sets = PATTERNS["file-tree"]!.sets
    const ownF = new Set(Object.keys(sets))
    // Without depiction, the folder row's icons would be instances the pattern places.
    const plain = { ...tree, parts: (tree.parts as Obj[]).map(({ depicts: _d, ...x }) => x) }
    expect(compositionProblems(plain, snapshot("FileTreeFolder"), identities(), sets.FileTreeFolder, ownF, owners(), variables()).some((x) => x.includes('is an instance of "Icon"'))).toBe(true)
    const painted = JSON.parse(JSON.stringify(snapshot("FileTreeFolder")))
    painted.variants[0].children.find((n: Obj) => n.name === "FileTreeFolderTrigger").paints = ["Mode::accent"]
    expect(compositionProblems(tree, painted, identities(), sets.FileTreeFolder, ownF, owners(), variables()).some((x) => x.includes("depicts sg.component.button and draws Mode::accent itself"))).toBe(true)
  })

  it("accept several layers only for a repeated region or part", () => {
    const sets = PATTERNS["stack-trace"]!.sets
    const single = { ...stack(), parts: (stack().parts as Obj[]).map((x) => (x.id === "part.frame" ? { ...x, cardinality: "1" } : x)) }
    expect(compositionProblems(single, snapshot("StackTraceFrameList"), identities(), sets.StackTraceFrameList, own, owners(), variables()).some((x) => x.includes("part.frame expects 1 layer at children > StackTraceFrame; found 4"))).toBe(true)
  })

  it("leave every earlier pattern snapshot without vars, so their evidence is unchanged", () => {
    for (const set of ["Checkpoint", "Confirmation", "MessageTurn", "Chat", "Plan", "Sources"]) expect(JSON.stringify(snapshot(set))).not.toContain('"vars"')
  })
})

describe("records", () => {
  it("record DSC-185 to DSC-187 and re-point the tokenlens record to the Context pattern", () => {
    const c = json("inventory/classification.json") as Obj
    const dsc = (id: string) => (c.discrepancies as Obj[]).find((d) => d.id === id)!
    expect([dsc("DSC-185").entities, dsc("DSC-186").entities, dsc("DSC-187").entities]).toEqual([["sg.pattern.ai.suggestion"], ["sg.pattern.ai.file-tree"], ["sg.pattern.ai.stack-trace"]])
    expect((c.dependencies as Obj[]).find((d) => d.package === "tokenlens")).toEqual({ package: "tokenlens", components: ["sg.pattern.ai.context"], decision: "deferred" })
    expect(c.figmaRoleOverrides).not.toHaveProperty("Suggestion/Suggestions")
  })

  it("leave only code-block and shimmer of the 6g AI Elements entries, both without a Figma page", () => {
    const rest = (json("inventory/classification.json").entries as Obj[]).filter((e) => e.batch === "6g")
    expect(rest.map((e) => [e.id, e.figma])).toEqual([["sg.component.ai.code-block", null], ["sg.component.ai.shimmer", null]])
  })
})
