import { describe, expect, it } from "vitest"
import { projectPublic, transformVocabulary } from "@shadgentic/contracts"
import { validateDocuments } from "../src/index.ts"
import { caseName, FIXTURES, fixtureCases, loadCase } from "./helpers.ts"

const valid = loadCase(`${FIXTURES}valid/bindings`).inputs

describe("bindings", () => {
  it("use every transform of the vocabulary in at least one valid fixture", () => {
    const used = new Set<string>()
    for (const dir of fixtureCases().filter((c) => caseName(c).startsWith("valid/"))) {
      for (const input of loadCase(dir).inputs) {
        for (const m of input.content.matchAll(/"name": "([a-z-]+)"/g)) used.add(m[1]!)
      }
    }
    const missing = Object.keys(transformVocabulary.transforms).filter((t) => !used.has(t))
    expect(missing).toEqual([])
  })

  it("report declared coverage separately from implementation conformance", () => {
    const report = validateDocuments(valid)
    const bindings = report.documents.filter((d) => d.kind?.startsWith("binding."))
    expect(bindings).toHaveLength(3)
    const byPath = Object.fromEntries(bindings.map((b) => [b.path, b.coverage]))
    // prop.disabled is reached only through the lossy state variant, so Figma coverage is partial.
    for (const path of ["binding-figma.json", "binding-figma-acme.json"]) {
      expect(byPath[path]).toEqual({
        declared: "partial",
        partialMembers: ["sg.component.fixture-button#prop.disabled"],
        conformance: "not-verified",
      })
    }
    expect(byPath["binding-code.json"]).toEqual({ declared: "complete", partialMembers: [], conformance: "not-verified" })

    const incomplete = validateDocuments(loadCase(`${FIXTURES}invalid/bindings/uncovered-member`).inputs)
    expect(incomplete.documents.find((d) => d.path === "binding-figma.json")!.coverage!.declared).toBe("incomplete")
  })

  it("report conditional-only coverage as partial", () => {
    const conditional = valid.map((d) =>
      d.path === "binding-code.json"
        ? { ...d, content: d.content.replace('"target": {\n            "part": "part.icon-start"\n          },', '"target": {\n            "part": "part.icon-start"\n          },\n          "when": { "prop": "prop.size", "in": ["default"] },') }
        : d,
    )
    expect(conditional.find((d) => d.path === "binding-code.json")!.content).toContain('"when"')
    const report = validateDocuments(conditional)
    expect(report.summary.errors).toBe(0)
    expect(report.documents.find((d) => d.path === "binding-code.json")!.coverage!.partialMembers).toEqual([
      "sg.component.fixture-button#part.icon-start",
    ])
  })

  it("record deviation expiry without enforcing it", () => {
    const expired = valid.map((d) =>
      d.path === "binding-figma.json" ? { ...d, content: d.content.replace('"expiresAt": "2027-06-30"', '"expiresAt": "2000-01-01"') } : d,
    )
    expect(expired.find((d) => d.path === "binding-figma.json")!.content).toContain("2000-01-01")
    expect(validateDocuments(expired).summary.errors).toBe(0)
  })

  it("do not treat private identifiers inside `private` as leaks", () => {
    const report = validateDocuments(valid)
    expect(report.diagnostics.filter((d) => d.code === "SG-V001")).toEqual([])
  })
})

describe("Figma anatomy mappings (SG-B017)", () => {
  const rep = (extra: Record<string, unknown> = {}) => ({ path: ["label"], identity: { property: "Label", reference: "characters" }, cardinality: "1", ...extra })
  const part = (id: string, representations: unknown[]) => ({ part: id, representations, source: "Synthetic test mapping.", verification: { status: "pending" } })
  const run = (anatomy: unknown[], schemaVersion = "0.1.1") => {
    const inputs = valid.map((d) => {
      if (d.path !== "binding-figma.json") return d
      const doc = JSON.parse(d.content)
      doc.schemaVersion = schemaVersion
      doc.components[0].anatomy = anatomy
      return { ...d, content: JSON.stringify(doc) }
    })
    const report = validateDocuments(inputs)
    return report.diagnostics.filter((x) => x.severity === "error").map((x) => `${x.code} ${x.pointer}`)
  }

  it("accepts a valid mapping with identity, structure and a presence condition", () => {
    expect(run([part("part.label", [rep()]), part("part.icon-start", [{ path: ["icon"], when: { prop: "prop.size", in: ["default"] }, cardinality: "0..1" }])])).toEqual([])
  })

  it("requires schemaVersion 0.1.1 or later for anatomy, and leaves 0.1.0 documents without it valid", () => {
    expect(run([part("part.label", [rep()])], "0.1.0").some((e) => e.startsWith("SG-S001 /schemaVersion"))).toBe(true)
    expect(validateDocuments(valid).summary.errors).toBe(0)
  })

  it("rejects unknown parts, duplicate parts, unknown identities and part conditions", () => {
    expect(run([part("part.nope", [rep()])])).toEqual(["SG-B017 /components/0/anatomy/0/part"])
    expect(run([part("part.label", [rep()]), part("part.label", [{ path: ["text"], cardinality: "1" }])])).toEqual(["SG-B017 /components/0/anatomy/1/part"])
    expect(run([part("part.label", [rep({ identity: { property: "Nope", reference: "visible" } })])])).toEqual(["SG-B017 /components/0/anatomy/0/representations/0/identity/property"])
    expect(run([part("part.label", [rep({ when: { part: "part.icon-start", present: true } })])])).toEqual(["SG-B017 /components/0/anatomy/0/representations/0/when"])
  })

  it("never projects anatomy mappings or their identities publicly", () => {
    const doc = JSON.parse(valid.find((d) => d.path === "binding-figma.json")!.content)
    doc.schemaVersion = "0.1.1"
    doc.components[0].anatomy = [part("part.label", [rep()])]
    const projected = projectPublic(doc)
    expect(projected.ok).toBe(true)
    const text = JSON.stringify(projected)
    for (const absent of ["anatomy", "representations", "Label#1:5", "Synthetic test mapping."]) expect(text).not.toContain(absent)
  })

  it("rejects one layer representing two parts under overlapping conditions", () => {
    const icon = { path: ["icon"], cardinality: "1" }
    expect(run([part("part.icon-start", [icon]), part("part.label", [icon])])).toEqual(["SG-B017 /components/0/anatomy/1/representations/0"])
    // Disjoint conditions are not ambiguous.
    expect(run([part("part.icon-start", [{ ...icon, when: { prop: "prop.size", in: ["default"] } }]), part("part.label", [{ ...icon, when: { prop: "prop.size", in: ["icon"] } }])])).toEqual([])
  })
})

describe("context axes realized by an ancestor marker (SG-B015)", () => {
  const withMode = (path: string, values: Record<string, string>, extra: Record<string, string> = {}) =>
    validateDocuments(
      valid.map((d) => {
        if (d.path !== path) return d
        const doc = JSON.parse(d.content)
        doc.modes = [...(doc.modes ?? []), { axis: "sg.config.axis.direction", ...extra, values }]
        return { ...d, content: JSON.stringify(doc) }
      }),
    ).diagnostics.filter((x) => x.severity === "error").map((x) => `${x.code} ${x.message}`)

  it("accepts a code binding context mode whose values are :root or ancestor data attributes", () => {
    expect(withMode("binding-code.json", { "sg.config.direction.ltr": ":root", "sg.config.direction.rtl": "[data-dir=rtl]" })).toEqual([])
  })

  it("rejects other selectors, and context modes in Figma bindings", () => {
    expect(withMode("binding-code.json", { "sg.config.direction.ltr": ":root", "sg.config.direction.rtl": ".rtl" })).toEqual(expect.arrayContaining([expect.stringMatching(/^SG-B015 .*nor a code context axis realized by an ancestor data attribute/)]))
    expect(withMode("binding-figma.json", { "sg.config.direction.ltr": "LTR", "sg.config.direction.rtl": "RTL" }, { collection: "Direction" })).toEqual(expect.arrayContaining([expect.stringMatching(/^SG-B015 .*is not a token-mode or color-mode axis/)]))
  })
})

describe("pattern bindings (Step 6g-0)", () => {
  // A pattern binds like a component whose parts are its regions: Figma only, schemaVersion 0.1.4.
  const region = (id: string) => ({ part: id, representations: [{ path: [id.slice(7)], cardinality: "1" }], source: "Synthetic test mapping.", verification: { status: "pending" } })
  const entry = (extra: Record<string, unknown> = {}) => ({
    use: { contract: "sg.pattern.fixture-field", range: "^0.1.0" },
    set: { name: "Field" },
    private: { setKey: "FIXTUREsetKEY", nodeId: "1:1" },
    properties: [],
    anatomy: [region("region.label"), region("region.control")],
    notRepresented: [{ ref: "sg.config.axis.direction", reason: "not-applicable", note: "Synthetic." }],
    ...extra,
  })
  const run = (path: "binding-figma.json" | "binding-code.json", e: Record<string, unknown>, schemaVersion = "0.1.4") => {
    const inputs = valid.map((d) => {
      if (d.path !== path) return d
      const doc = JSON.parse(d.content)
      doc.schemaVersion = schemaVersion
      doc.components = [...doc.components, e]
      return { ...d, content: JSON.stringify(doc) }
    })
    return validateDocuments(inputs).diagnostics.filter((x) => x.severity === "error").map((x) => `${x.code} ${x.pointer}`)
  }

  it("accepts a Figma entry mapping every region of the pattern", () => {
    expect(run("binding-figma.json", entry())).toEqual([])
  })

  it("requires schemaVersion 0.1.4 or later for a pattern contract", () => {
    expect(run("binding-figma.json", entry(), "0.1.3")).toContain("SG-S001 /schemaVersion")
  })

  it("rejects an unmapped region, an unknown region and an unmapped context", () => {
    expect(run("binding-figma.json", entry({ anatomy: [region("region.label")] }))).toEqual(["SG-B010 /components/1/anatomy"])
    expect(run("binding-figma.json", entry({ anatomy: [region("region.label"), region("region.control"), region("region.nope")] }))).toEqual(["SG-B017 /components/1/anatomy/2/part"])
    expect(run("binding-figma.json", entry({ notRepresented: [] }))).toEqual(["SG-B010 /components/1"])
  })

  it("requires an approved deviation for a platform-only property, as for components", () => {
    const deviations = [{ id: "dev.open", ref: "region.control", kind: "extension", description: "Synthetic.", status: "proposed" }]
    expect(run("binding-figma.json", entry({ platformOnly: [{ property: "open", reason: "Synthetic.", deviation: "dev.open" }], deviations }))).toEqual(["SG-D001 /components/1/platformOnly/0/deviation"])
  })

  it("rejects a code binding of a pattern: a pattern has no code export of its own", () => {
    expect(run("binding-code.json", { use: { contract: "sg.pattern.fixture-field", range: "^0.1.0" }, module: "@/components/ui/field", exports: [{ name: "Field", role: "component" }] })).toEqual(["SG-B001 /components/1/use/contract"])
  })

  describe("pattern-owned parts (Step 6g-3b, ADR S6-101)", () => {
    // The field pattern with parts: a required row, an optional hint, a repeated depicting group.
    const parts = [
      { id: "part.row", role: "element", cardinality: "1", overflow: "scroll-inline" },
      { id: "part.hint", role: "content", cardinality: "0..1", parent: "part.row" },
      { id: "part.group", role: "element", cardinality: "0..n", parent: "part.group", depicts: "sg.component.fixture-label" },
    ]
    const withParts = (e: Record<string, unknown>) => {
      const inputs = valid.map((d) => {
        const doc = JSON.parse(d.content)
        if (d.path === "field.json") Object.assign(doc, { schemaVersion: "0.1.1", parts, tokenBindings: [], required: [] })
        else if (d.path === "binding-figma.json") Object.assign(doc, { schemaVersion: "0.1.4", components: [...doc.components, e] })
        else return d
        return { ...d, content: JSON.stringify(doc) }
      })
      return validateDocuments(inputs).diagnostics.filter((x) => x.severity === "error").map((x) => `${x.code} ${x.pointer}`)
    }
    const part = (id: string, path: string[], cardinality = "1") => ({ part: id, representations: [{ path, cardinality }], source: "Synthetic test mapping.", verification: { status: "pending" } })
    const regions = [region("region.label"), region("region.control")]

    it("accept a binding mapping every region and every required part; optional and repeated parts may resolve or stay unmapped", () => {
      expect(withParts(entry({ anatomy: [...regions, part("part.row", ["row"])] }))).toEqual([])
      expect(withParts(entry({ anatomy: [...regions, part("part.row", ["row"]), part("part.hint", ["row", "hint"], "0..1"), part("part.group", ["group"], "0..1")] }))).toEqual([])
    })

    it("reject an unmapped required part, and a part the pattern does not own", () => {
      expect(withParts(entry({ anatomy: regions }))).toEqual(["SG-B010 /components/1/anatomy"])
      expect(withParts(entry({ anatomy: [...regions, part("part.row", ["row"]), part("part.nope", ["nope"])] }))).toEqual(["SG-B017 /components/1/anatomy/3/part"])
    })

    it("leave pattern documents without parts unchanged: regions alone cover the pattern", () => {
      expect(run("binding-figma.json", entry())).toEqual([])
    })
  })
})
