import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { componentConditions } from "@shadgentic/validation"
import { describe, expect, it } from "vitest"
import { buildFigmaButtonParity } from "../src/figma-button.ts"
import { anatomyMapping } from "../src/parity/figma/anatomy.ts"
import { loadButtonInputs } from "../src/parity-evidence.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const configuration = json("contracts/configurations/shadgentic.json")

// A synthetic tag (not Shadgentic data): a size prop, a label part bound to a TEXT property, an
// optional icon bound to a BOOLEAN property, and a dot that exists only in small variants.
const tag = {
  id: "sg.component.tag",
  props: [{ id: "prop.size", type: "enum", values: ["sm", "md"] }],
  parts: [{ id: "part.root", cardinality: "1" }, { id: "part.label", cardinality: "1" }, { id: "part.icon", cardinality: "0..1" }, { id: "part.dot", cardinality: "0..1" }],
}
const conditions = componentConditions(tag, configuration)
const labelRep = { path: ["label"], layerType: "FRAME", identity: { property: "Label", reference: "characters" }, cardinality: "1" }
const iconRep = { path: ["icon"], layerType: "INSTANCE", identity: { property: "Icon", reference: "visible" }, cardinality: "1" }
const entry = (anatomy: Obj[]) => ({
  set: { name: "Tag" },
  properties: [
    { figma: { name: "Label", type: "TEXT" }, private: { propertyId: "Label#1:1" } },
    { figma: { name: "Icon", type: "BOOLEAN" }, private: { propertyId: "Icon#1:2" } },
  ],
  anatomy,
})
const ANATOMY = [
  { part: "part.label", representations: [labelRep] },
  { part: "part.icon", representations: [iconRep] },
  { part: "part.dot", representations: [{ path: ["dot"], when: { prop: "prop.size", in: ["sm"] }, cardinality: "1" }] },
]
const text = (ref = "Label#1:1") => ({ name: "label", type: "FRAME", propertyRefs: {}, text: { propertyRefs: { characters: ref } } })
const icon = (name = "icon", ref = "Icon#1:2") => ({ name, type: "INSTANCE", propertyRefs: { visible: ref } })
const dot = { name: "dot", type: "FRAME", propertyRefs: {} }
const vars = (size: string) => new Map([["prop:prop.size", size]])
const resolve = (children: Obj[], size = "sm", anatomy: Obj[] = ANATOMY) => anatomyMapping(entry(anatomy), conditions).resolve({ children }, vars(size))
const status = (r: ReturnType<typeof resolve>) => Object.fromEntries(r.results.map((x) => [x.part, x.status]))

describe("Figma anatomy resolution", () => {
  it("resolves stable identities, structural paths and conditional presence", () => {
    const r = resolve([icon(), text(), dot])
    expect(status(r)).toEqual({ "part.label": "resolved", "part.icon": "resolved", "part.dot": "structural" })
    expect([...r.layers.keys()]).toEqual(["part.label", "part.icon", "part.dot"])
    const md = resolve([icon(), text()], "md")
    expect(status(md)).toEqual({ "part.label": "resolved", "part.icon": "resolved", "part.dot": "absent" })
    expect(md.layers.has("part.dot")).toBe(false)
  })

  it("follows the identity through a layer rename or a structural move, and reports the drift", () => {
    const renamed = resolve([icon("glyph"), text(), dot])
    expect(renamed.results.find((x) => x.part === "part.icon")).toEqual({ part: "part.icon", status: "moved", path: ["glyph"] })
    expect(renamed.layers.get("part.icon")?.name).toBe("glyph")
    const nested = resolve([{ name: "slot", type: "FRAME", propertyRefs: {}, children: [icon()] }, text(), dot])
    expect(nested.results.find((x) => x.part === "part.icon")).toMatchObject({ status: "moved", path: ["slot", "icon"] })
  })

  it("never substitutes a similarly named layer when the identity does not resolve", () => {
    // The layer named "icon" now references another property: a candidate, not the identity.
    const r = resolve([icon("icon", "Other#9:9"), text(), dot])
    expect(r.results.find((x) => x.part === "part.icon")).toEqual({ part: "part.icon", status: "identity-mismatch", path: ["icon"], candidates: [["icon"]] })
    expect(r.layers.has("part.icon")).toBe(false)
  })

  it("reports missing, duplicate, incompatible, unexpected and ambiguous targets", () => {
    expect(status(resolve([text(), dot]))["part.icon"]).toBe("missing")
    expect(status(resolve([icon(), icon("icon copy"), text(), dot]))["part.icon"]).toBe("duplicate")
    expect(status(resolve([icon(), text(), dot, { ...dot }]))["part.dot"]).toBe("duplicate")
    expect(status(resolve([{ ...icon(), type: "FRAME" }, text(), dot]))["part.icon"]).toBe("incompatible")
    expect(status(resolve([icon(), text(), dot], "md"))["part.dot"]).toBe("unexpected")
    const twoWays = [{ part: "part.icon", representations: [iconRep, { path: ["badge"], cardinality: "1" }] }]
    const r = resolve([icon(), { name: "badge", type: "FRAME", propertyRefs: {} }], "sm", twoWays)
    expect(r.results).toEqual([{ part: "part.icon", status: "ambiguous", candidates: [["icon"], ["badge"]] }])
    expect(r.layers.size).toBe(0)
  })

  it("supports several representations, optional cardinality and unknown identities", () => {
    const either = [{ part: "part.icon", representations: [{ ...iconRep, when: { prop: "prop.size", in: ["sm"] } }, { path: ["glyph"], when: { prop: "prop.size", in: ["md"] }, cardinality: "0..1" }] }]
    expect(status(resolve([icon()], "sm", either))).toEqual({ "part.icon": "resolved" })
    expect(status(resolve([{ name: "glyph", type: "INSTANCE", propertyRefs: {} }], "md", either))).toEqual({ "part.icon": "structural" })
    expect(status(resolve([], "md", either))).toEqual({ "part.icon": "absent" })
    expect(() => anatomyMapping(entry([{ part: "part.icon", representations: [{ ...iconRep, identity: { property: "Nope", reference: "visible" } }] }]), conditions)).toThrow(/has no private propertyId/)
    // A presence condition over a variable the variant does not define is unsupported, not false.
    expect(() => anatomyMapping(entry([{ part: "part.dot", representations: [{ path: ["dot"], when: { prop: "prop.size", in: ["sm"] }, cardinality: "1" }] }]), conditions).resolve({ children: [] }, new Map())).toThrow(/Unsupported condition variable/)
  })
})

describe("Button anatomy and observation scope", () => {
  const inputs = loadButtonInputs(root)
  const report = buildFigmaButtonParity(inputs)
  const [button] = report.anatomy.resolution

  it("resolves every Button part from the binding, with no problems and current verification evidence", () => {
    expect(button!.parts).toEqual(["part.icon-start", "part.label", "part.icon-end", "part.icon"])
    expect(button!.results.map((r) => [r.part, r.status, r.variants])).toEqual([
      ["part.icon-start", "absent", 288],
      ["part.icon-start", "resolved", 288],
      ["part.label", "absent", 288],
      // The label frame resolves by path; its text layer carries the Label reference (checked below).
      ["part.label", "structural", 288],
      ["part.icon-end", "absent", 288],
      ["part.icon-end", "resolved", 288],
      ["part.icon", "absent", 288],
      ["part.icon", "structural", 288],
    ])
    expect(button!.verification.every((v) => v.evidence === "current" && v.status === "verified")).toBe(true)
    expect(report.anatomy.problems).toEqual([])
  })

  it("marks the verification evidence stale for a different snapshot, and unchecked without its digest", () => {
    expect(buildFigmaButtonParity({ ...inputs, componentDigest: "0".repeat(64) }).anatomy.resolution[0]!.verification.every((v) => v.evidence === "stale")).toBe(true)
    expect(buildFigmaButtonParity({ ...inputs, componentDigest: undefined }).anatomy.resolution[0]!.verification.every((v) => v.evidence === "unchecked")).toBe(true)
  })

  it("detects a renamed property reference as a problem instead of reading a lookalike layer", () => {
    const component = structuredClone(inputs.component)
    for (const v of component.variants as Obj[])
      for (const c of v.children as Obj[])
        if (c.name === "label") for (const t of [c.text, ...((c.children ?? []) as Obj[])]) if (t?.propertyRefs?.characters) t.propertyRefs = { characters: "Label#0:0" }
    const r = buildFigmaButtonParity({ ...inputs, component })
    expect(r.anatomy.problems.length).toBe(288)
    expect(r.anatomy.problems[0]!.problems).toContain("label text is not bound to Label")
  })

  it("classifies every dimension and never reports runtime evidence", () => {
    const s = report.observationScope
    expect([s.scopeVersion, s.evidence, s.runtime]).toEqual([1, "static", "not-verified"])
    const by = Object.fromEntries(s.dimensions.map((d) => [d.id, d.classification]))
    expect(by).toMatchObject({
      "prop.variant": "observed",
      "prop.size": "observed",
      "prop.children": "fixed",
      "state.hover": "observed",
      "state.pressed": "simulated",
      "state.expanded": "unrepresented",
      "sg.config.axis.color-mode": "inferred",
      "sg.config.axis.direction": "observed",
      "sg.config.axis.button-group": "fixed",
      "part.root": "fixed",
      "part.icon-start": "inferred",
      "part.label": "observed",
    })
    expect(s.coverage).toEqual({ observations: 2880, comparisons: 37856, unverifiedComparisons: 0, complete: true, incomplete: [] })
    expect(s.unsupported.map((u) => u.kind === "property" && u.property)).toEqual(["pointer-events", "translate-y"])
  })

  it("never establishes complete coverage from an incomplete snapshot", () => {
    const component = structuredClone(inputs.component)
    component.variants = (component.variants as Obj[]).slice(1)
    component.completeness = { ...component.completeness, variants: 575, cartesian: false, missing: ["default|default|enabled|ltr"] }
    const s = buildFigmaButtonParity({ ...inputs, component }).observationScope
    expect(s.coverage.complete).toBe(false)
    expect(s.coverage.incomplete).toEqual(["Button: snapshot is not the complete variant product", "Button: 1 variant(s) missing from the snapshot"])
  })

  it("keeps private identifiers out of the anatomy results and observation scope", () => {
    const text = JSON.stringify({ resolution: report.anatomy.resolution, scope: report.observationScope })
    const library = json("bindings/figma/shadgentic-library.json")
    const privates = [library.library.private.fileKey, ...(library.components as Obj[]).flatMap((c) => [c.private.setKey, c.private.nodeId, ...(c.properties as Obj[]).map((p) => p.private?.propertyId).filter(Boolean)])]
    for (const p of privates) expect(text).not.toContain(p)
    expect(text).not.toMatch(/VariableID:|"\d+:\d+"/)
  })
})

