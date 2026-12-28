import { describe, expect, it } from "vitest"
import { generateDocs, INTERNAL_NOTICE, scanOutput } from "../src/index.ts"
import { fixture, publishAll } from "./support.ts"

const ok = (r: ReturnType<typeof generateDocs>) => {
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r
}

describe("publication security", () => {
  it("defaults to the public audience and includes only authorized documents", () => {
    const draft = ok(generateDocs(fixture()))
    expect(draft.dataset.audience).toBe("public")
    expect(draft.manifest.documents).toEqual([])
    const published = ok(generateDocs(fixture(publishAll())))
    expect(published.manifest.documents.map((d) => d.id)).toEqual([
      "sg.binding.code.fixture-react",
      "sg.binding.figma.fixture-library",
      "sg.component.fixture-button",
      "sg.component.fixture-icon",
      "sg.config.fixture",
      "sg.tokenset.fixture",
    ])
  })

  it("never publishes an organization binding without an explicit grant", () => {
    const r = ok(generateDocs(fixture((n, d) => { publishAll()(n, d); if (n === "binding-figma-acme") d.status = "published" })))
    expect(r.manifest.documents.some((d) => d.id.includes("acme"))).toBe(false)
  })

  it("includes unpublished documents only for the internal audience, with a notice", () => {
    const r = ok(generateDocs(fixture(), { audience: "internal" }))
    expect(r.dataset.notices).toEqual([INTERNAL_NOTICE])
    expect(r.manifest.internal?.sources.length).toBe(7)
    const pub = ok(generateDocs(fixture(publishAll())))
    expect(pub.manifest.internal).toBeUndefined()
    expect(pub.files["manifest.json"]).not.toContain("sha256\": \"")
  })

  it("refuses published documents under an unapproved license", () => {
    const r = generateDocs(fixture((n, d) => { publishAll()(n, d); if (n === "tokens") d.license = { spdx: "LicenseRef-Shadgentic" } }))
    expect(r.ok).toBe(false)
  })
})

describe("dependency-closure authorization", () => {
  it("rejects a published component that depends on an unpublished token set", () => {
    const r = generateDocs(fixture(publishAll(["tokens"])))
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errors.join()).toContain("sg.component.fixture-button is published but depends on unpublished sg.tokenset.fixture")
  })

  it("rejects a published token set whose configuration is unpublished (resolved values would expose it)", () => {
    const r = generateDocs(
      fixture((n, d) => {
        publishAll(["configuration"])(n, d)
        if (n === "tokens") {
          const t = d.tokens[0]
          const value = t.value
          delete t.value
          t.axes = ["sg.config.axis.color-mode"]
          t.values = ["light", "dark"].map((m) => ({ select: { "sg.config.axis.color-mode": `sg.config.color-mode.${m}` }, value }))
        }
      }),
    )
    expect(!r.ok && r.errors.some((e) => e.startsWith("sg.tokenset.fixture is published but depends on unpublished sg.config.fixture"))).toBe(true)
  })

  it("rejects a published binding whose contract is unpublished (mappings would expose it)", () => {
    const r = generateDocs(fixture((n, d) => { if (n === "binding-code" || n === "configuration" || n === "tokens") d.status = "published" }))
    expect(!r.ok && r.errors.some((e) => e.startsWith("sg.binding.code.fixture-react is published but depends on unpublished sg.component.fixture-button"))).toBe(true)
  })

  it("reports the path through which an unauthorized document is reached", () => {
    const r = generateDocs(fixture(publishAll(["configuration"])))
    expect(!r.ok && r.errors.find((e) => e.startsWith("sg.binding.code.fixture-react"))).toMatch(/\(via sg\.binding\.code\.fixture-react\)$/)
  })
})

describe("patterns with pattern-owned parts (Step 6g-3b, ADR S6-101)", () => {
  // A synthetic pattern whose part binds a fixture token: the token set enters its closure.
  const pattern = (status: string) => ({
    path: "pattern.json",
    content: JSON.stringify({
      $schema: "https://shadgentic.com/schemas/contracts/0.1/pattern.schema.json",
      schemaVersion: "0.1.1",
      kind: "pattern",
      id: "sg.pattern.fixture-toolbar",
      version: "0.1.0",
      status,
      title: "Fixture toolbar",
      license: { spdx: "MIT" },
      provenance: { class: "original", notes: "Synthetic test fixture. Not Shadgentic specification data." },
      uses: [{ contract: "sg.component.fixture-button", range: "^0.1.0" }],
      regions: [{ id: "region.actions", cardinality: "1..n", accepts: ["sg.component.fixture-button"], parent: "part.row" }],
      parts: [{ id: "part.row", role: "element", cardinality: "1", overflow: "scroll-inline" }, { id: "part.label", role: "content", cardinality: "0..1", parent: "part.row" }],
      tokenBindings: [{ id: "binding.label-fg", part: "part.label", property: "foreground-color", priority: 0, token: "sg.token.base.gray-900" }],
    }),
  })

  it("publish a pattern with its parts when its components and token set are published", () => {
    const r = ok(generateDocs([...fixture(publishAll()), pattern("published")]))
    const doc = r.dataset.patterns?.find((p) => p.id === "sg.pattern.fixture-toolbar")
    expect((doc?.document as Record<string, any>).parts.map((p: { id: string }) => p.id)).toEqual(["part.row", "part.label"])
  })

  it("reject a published pattern whose part binds a token of an unpublished token set (dependency closure)", () => {
    const r = generateDocs([...fixture(publishAll(["tokens"])), pattern("published")])
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errors.join()).toContain("sg.pattern.fixture-toolbar is published but depends on unpublished sg.tokenset.fixture")
  })

  it("invalidate the cache key when a part or the token set it binds changes, and reproduce the same output from the same inputs", () => {
    const key = (docs: ReturnType<typeof fixture>) => ok(generateDocs(docs, { audience: "internal" })).manifest.cacheKey
    const base = [...fixture(), pattern("draft")]
    const again = ok(generateDocs([...fixture(), pattern("draft")], { audience: "internal" }))
    expect(again.files).toEqual(ok(generateDocs(base, { audience: "internal" })).files)
    const tokens = fixture((n, d) => { if (n === "tokens") d.tokens[0].description = "Changed." })
    expect(key([...tokens, pattern("draft")])).not.toBe(key(base))
    const changed = { ...pattern("draft") }
    changed.content = changed.content.replace('"cardinality":"0..1"', '"cardinality":"1"')
    expect(changed.content).not.toBe(pattern("draft").content)
    expect(key([...fixture(), changed])).not.toBe(key(base))
  })

  it("keep a draft pattern's parts internal: public output excludes them, internal output carries them with its notice", () => {
    expect(ok(generateDocs([...fixture(publishAll()), pattern("draft")])).files["dataset.json"]).not.toContain("part.row")
    const internal = ok(generateDocs([...fixture(), pattern("draft")], { audience: "internal" }))
    expect(internal.dataset.notices).toEqual([INTERNAL_NOTICE])
    expect(internal.files["dataset.json"]).toContain("part.row")
  })
})

describe("leak scanning of final outputs", () => {
  it("contains no private identifier of any input", () => {
    const inputs = fixture(publishAll())
    const privates = inputs.flatMap((i) => [...i.content.matchAll(/"(?:fileKey|key|setKey|nodeId|propertyId|variableId)": "([^"]+)"/g)].map((m) => m[1]!))
    expect(privates.length).toBeGreaterThan(0)
    const r = ok(generateDocs(inputs))
    for (const p of privates) for (const text of Object.values(r.files)) expect(text).not.toContain(p)
    for (const [name, text] of Object.entries(r.files)) expect(scanOutput(name, text, r.sensitive)).toEqual([])
  })

  it("detects seeded private values and identifier shapes in a final output", () => {
    const r = ok(generateDocs(fixture(publishAll())))
    const seeded = r.files["dataset.json"].replace('"notices": []', `"notices": ["${[...r.sensitive].find((s) => s.length >= 8)}", "7anL45Tfh1VffRP6bfYAEx", "12:345"]`)
    const errors = scanOutput("dataset.json", seeded, r.sensitive)
    expect(errors.some((e) => e.includes("private value"))).toBe(true)
    expect(errors.some((e) => e.includes("Figma file key"))).toBe(true)
    expect(errors.some((e) => e.includes("Figma node id"))).toBe(true)
  })

  it("does not reveal private changes through public digests", () => {
    const a = ok(generateDocs(fixture(publishAll())))
    const b = ok(generateDocs(fixture((n, d) => { publishAll()(n, d); if (n === "binding-figma") d.library.private.fileKey = "CHANGEDfileKEY0000000009" })))
    expect(b.files).toEqual(a.files)
  })
})
