// Other compositions (Step 6g-2): Message (AI), Model Selector, Prompt Input and Chat over the 6g-0
// pipeline. Each page draws one set composing house components, with no component of its own (ADR
// S6-95); an unbound house part (InputGroupButton, DSC-069) takes its identity from the inventory
// (S6-99). The evidence checks every variant of each committed composition snapshot against its
// contract and region mapping.

import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { compositionIdentities, compositionProblems, placedInstances } from "../src/pattern-composition.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const C = (n: string) => `sg.component.${n}`
const bound = () => new Map((json("bindings/figma/shadgentic-library.json").components as Obj[]).map((c) => [c.set.name as string, c.use.contract as string]))
const identities = () => compositionIdentities(bound(), json("inventory/inventory.json").entries)

const ADDON_END = ["children", "InputGroup", "InputGroupAddon (block-end)"]
const TRIGGERS = [...ADDON_END, "children", "flex", "ml-auto"]
const TURN = ["children", "Message", "MessageContent", "children"]
const at = (part: string, paths: string[][], cardinality: string) => ({ part, representations: paths.map((path) => ({ path, cardinality })) })

// Per pattern: the page, its set with the region mapping, the contracts it uses, the sets it places
// and the upstream item.
const PATTERNS: Record<string, { page: string; set: string; upstream: string | null; uses: string[]; placed: string[]; anatomy: Obj[] }> = {
  message: {
    page: "Message (AI)", set: "MessageTurn", upstream: "message", uses: [C("message"), C("bubble"), C("code-block"), C("tooltip"), C("button")],
    placed: ["Bubble", "Button", "CodeBlock", "CodeBlockLine", "Message", "MessageFooter", "TooltipTrigger"],
    anatomy: [at("region.message", [["children", "Message"]], "1"), at("region.bubble", [[...TURN, "Bubble"]], "0..1"), at("region.actions", [[...TURN, "MessageFooter"]], "1")],
  },
  "model-selector": {
    page: "Model Selector", set: "ModelSelector", upstream: "model-selector", uses: [C("input-group"), C("dropdown-menu")],
    placed: ["DropdownMenuContent", "DropdownMenuLabel", "DropdownMenuRadioItem", "DropdownMenuSeparator", "InputGroup", "InputGroupButton"],
    anatomy: [
      at("region.field", [["children", "InputGroup"]], "1"),
      at("region.model", [[...TRIGGERS, "DropdownMenuTrigger (model)"]], "1"),
      at("region.effort", [[...TRIGGERS, "DropdownMenuTrigger (effort)"]], "1"),
      at("region.menu", [["menu", "DropdownMenuContent (model)"], ["menu", "DropdownMenuContent (effort)"]], "0..1"),
    ],
  },
  "prompt-input": {
    page: "Prompt Input", set: "PromptInput", upstream: "prompt-input", uses: [C("input-group"), C("attachment")],
    placed: ["Attachment", "InputGroup", "InputGroupButton"],
    anatomy: [at("region.field", [["children", "InputGroup"]], "1"), at("region.attachments", [["children", "InputGroup", "InputGroupAddon (block-start)"]], "0..1"), at("region.actions", [ADDON_END], "1")],
  },
  chat: {
    page: "Chat", set: "Chat", upstream: null, uses: [C("card"), C("button"), C("message-scroller"), C("message"), C("bubble"), C("trace"), C("code-block"), C("empty"), C("input-group")],
    placed: ["Bubble", "Button", "CardDescription", "CardTitle", "CodeBlock", "CodeBlockLine", "Empty", "InputGroup", "InputGroupButton", "Message", "MessageScroller", "MessageScrollerContent", "MessageScrollerItem", "MessageScrollerViewport", "Trace", "TraceCollapsible"],
    anatomy: [
      at("region.title", [["header", "flex-col gap-1", "CardTitle"]], "1"),
      at("region.description", [["header", "flex-col gap-1", "CardDescription"]], "1"),
      at("region.actions", [["header", "Button (reset)"]], "1"),
      at("region.messages", [["children", "MessageScroller"]], "0..1"),
      at("region.empty", [["children", "Empty"]], "0..1"),
      at("region.composer", [["footer", "InputGroup"]], "1"),
    ],
  },
}
const snapshot = (set: string) => json(`evidence/figma/patterns/${set.toLowerCase()}.snapshot.json`) as Obj
const contract = (slug: string) => json(`contracts/patterns/ai/${slug}.json`) as Obj

describe.each(Object.entries(PATTERNS))("%s", (slug, p) => {
  const id = `sg.pattern.ai.${slug}`

  it("is a 6g-2 pattern in the inventory, with its page and upstream reference, and a contract composing only onboarded components", () => {
    const e = (json("inventory/classification.json").entries as Obj[]).find((x) => x.id === id)!
    expect([e.kind, e.batch, e.figma, e.upstream]).toEqual(["pattern", "6g-2", { page: p.page }, p.upstream ? { source: "ai-elements", name: p.upstream } : null])
    const c = contract(slug)
    expect([c.kind, c.status, c.uses.map((u: Obj) => u.contract), c.contexts, c.tokenBindings, c.required]).toEqual(["pattern", "published", p.uses, ["sg.config.axis.direction"], [], []])
    expect(Object.keys(c)).not.toContain("states")
    for (const u of c.uses as Obj[]) expect(json(`contracts/components/${u.contract.slice("sg.component.".length)}.json`).version).toMatch(/^0\.1\.\d+$/)
    expect(c.provenance.class).toBe(p.upstream ? "upstream-derived" : "original")
    expect((c.regions as Obj[]).map((r) => r.id)).toEqual(p.anatomy.map((a) => a.part))
  })

  it("captures its page's set with every variant (the cartesian product)", () => {
    const s = snapshot(p.set)
    expect([s.snapshotKind, s.componentSet.name, s.variants.length, s.completeness.cartesian]).toEqual(["composition", p.set, s.completeness.expected, true])
    expect((json("evidence/figma/inventory.pages.json") as Obj)[p.page].sets.find((x: unknown[]) => x[0] === p.set)[1]).toBe(s.variants.length)
  })

  it("places only sets whose identity is a contract it uses, and its region mapping holds in every variant", () => {
    const s = snapshot(p.set)
    expect(compositionProblems(contract(slug), s, identities(), p.anatomy)).toEqual([])
    const placed = new Set((s.variants as Obj[]).flatMap((v) => placedInstances(v.children).map((i) => i.set)))
    expect([...placed].sort()).toEqual(p.placed)
  })
})

const BINDING = "bindings/figma/shadgentic-library-patterns.json"
const REVIEW = "https://github.com/matmac/shadgentic/pull/99#pullrequestreview-6260626963"

describe("Figma bindings (approved in the #99 review)", () => {
  const entries = (json(BINDING).components as Obj[]).filter((c) => c.use.contract.slice("sg.pattern.ai.".length) in PATTERNS)

  it("bind the set of each of the four pages, with the region mapping the evidence checks and the snapshot's identifiers", () => {
    expect(entries.map((e) => `${e.use.contract} ${e.set.name}`)).toEqual(Object.entries(PATTERNS).map(([slug, p]) => `sg.pattern.ai.${slug} ${p.set}`))
    for (const e of entries) {
      const p = PATTERNS[e.use.contract.slice("sg.pattern.ai.".length)]!
      const s = snapshot(e.set.name)
      expect([e.private.nodeId, e.private.setKey]).toEqual([s.componentSet.private.nodeId, s.componentSet.private.key])
      expect((e.anatomy as Obj[]).map((a) => ({ part: a.part, representations: a.representations.map((r: Obj) => ({ path: r.path, cardinality: r.cardinality })) }))).toEqual(p.anatomy)
      for (const a of e.anatomy as Obj[]) expect(a.verification.evidence.digest).toBe(`sha256:${createHash("sha256").update(readFileSync(join(root, `evidence/figma/patterns/${e.set.name.toLowerCase()}.snapshot.json`))).digest("hex")}`)
    }
  })

  it("map only dir, to the direction context, and declare every other variant property Figma-only under an approved deviation", () => {
    for (const e of entries) {
      expect((e.properties as Obj[]).map((p) => [p.figma.name, p.target])).toEqual([["dir", { context: "sg.config.axis.direction" }]])
      const variantProps = Object.entries(snapshot(e.set.name).componentSet.properties as Obj).filter(([k, v]) => v.type === "VARIANT" && k !== "dir").map(([k]) => k)
      expect((e.platformOnly as Obj[]).map((po) => po.property)).toEqual(variantProps)
      for (const d of e.deviations as Obj[]) expect([d.kind, d.status, d.approval]).toEqual(["extension", "approved", { by: "github:matmac", at: "2026-12-09", evidence: { kind: "pull-request-review", url: REVIEW } }])
    }
    expect(entries.flatMap((e) => (e.deviations as Obj[]).map((d) => d.id))).toEqual(["dev.messageturn-from-depiction", "dev.modelselector-open-depiction", "dev.promptinput-attachments-depiction", "dev.chat-state-depiction"])
  })

  it("leave Chat's Markdown set unbound (platform-only, DSC-007)", () => {
    expect((json(BINDING).components as Obj[]).some((c) => c.set.name === "Markdown")).toBe(false)
  })
})

describe("composition identities (Step 6g-2)", () => {
  it("give InputGroupButton, classified but not bound (DSC-069), Input Group's identity from the inventory; bound sets take precedence", () => {
    const b = bound()
    expect(b.has("InputGroupButton")).toBe(false)
    const ids = identities()
    expect(ids.get("InputGroupButton")).toBe(C("input-group"))
    for (const [set, contract] of b) expect(ids.get(set)).toBe(contract)
    expect(compositionIdentities(new Map([["InputGroupButton", C("button")]]), json("inventory/inventory.json").entries).get("InputGroupButton")).toBe(C("button"))
  })

  it("fail closed without the fallback, and never take a pattern's sets, a platform-only set or a name classified twice", () => {
    expect(compositionProblems(contract("prompt-input"), snapshot("PromptInput"), bound()).some((x) => x.includes('is an instance of "InputGroupButton", which no binding maps to a contract'))).toBe(true)
    const ids = identities()
    for (const set of ["MessageTurn", "Chat", "Markdown", "ChainOfThought"]) expect(ids.has(set)).toBe(false)
    const twice = [{ id: C("a"), kind: "component", figma: { sets: [{ name: "X", role: "part" }] } }, { id: C("b"), kind: "component", figma: { sets: [{ name: "X", role: "root" }] } }]
    expect(compositionIdentities(new Map(), twice).has("X")).toBe(false)
  })

  it("count Markdown in the assistant's turn as a content sample (DSC-007), never as a placed component", () => {
    const v = (snapshot("MessageTurn").variants as Obj[]).find((x) => x.props.from === "assistant" && x.props.dir === "ltr")!
    expect(JSON.stringify(v.children)).toContain('"set":"Markdown"')
    expect(placedInstances(v.children).map((i) => i.set)).not.toContain("Markdown")
  })
})

describe("records", () => {
  it("resolve DSC-007: Chat is mapped to its pattern, its Markdown set is platform-only and no Figma page stays unresolved", () => {
    const c = json("inventory/classification.json") as Obj
    const dsc = (c.discrepancies as Obj[]).find((d) => d.id === "DSC-007")!
    expect([dsc.entities, dsc.status]).toEqual([["sg.pattern.ai.chat"], "resolved"])
    expect(c.unresolvedFigmaPages).toEqual({})
    expect(c.figmaRoleOverrides["Chat/Markdown"]).toBe("platform-only")
  })

  it("record DSC-183: Chat's root draws the background surface, which a pattern contract cannot bind", () => {
    const dsc = (json("inventory/classification.json").discrepancies as Obj[]).find((d) => d.id === "DSC-183")!
    expect([dsc.entities, dsc.status]).toEqual([["sg.pattern.ai.chat"], "open"])
  })

  it("keep the AI Elements code identities unused, and Checkpoint, Confirmation and Suggestion outside 6g-2", () => {
    const entries = json("inventory/classification.json").entries as Obj[]
    const ids = new Set(entries.map((e) => e.id))
    for (const slug of ["message", "model-selector", "prompt-input"]) expect(ids.has(`sg.component.ai.${slug}`)).toBe(false)
    for (const slug of ["checkpoint", "confirmation", "suggestion"]) expect(entries.find((e) => e.id === `sg.component.ai.${slug}` || e.id === `sg.pattern.ai.${slug}`)!.batch).not.toBe("6g-2")
  })
})
