import { describe, expect, it } from "vitest"
import { canonicalize, parseStrictJson, type JsonValue } from "@shadgentic/contracts"
import { buildMappingIndex, indexDigest, type IndexOptions, type InputDocument, type MappingIndex } from "../src/index.ts"
import { FIXTURES, loadCase } from "./helpers.ts"

const valid = loadCase(`${FIXTURES}valid/bindings`).inputs
const sg: IndexOptions = { owner: "shadgentic:sg", audience: "internal" }
const build = (inputs: InputDocument[], options: IndexOptions = sg): MappingIndex => {
  const r = buildMappingIndex(inputs, options)
  if (!r.ok) throw new Error(r.reasons.join("; "))
  return r.index
}
const edit = (path: string, f: (d: { [k: string]: JsonValue }) => void) =>
  valid.map((i) => {
    if (i.path !== path) return i
    const d = (parseStrictJson(i.content) as { ok: true; value: { [k: string]: JsonValue } }).value
    f(d)
    return { path, content: `${JSON.stringify(d, null, 2)}\n` }
  })

describe("mapping index", () => {
  it("is identical for any input order", () => {
    const a = build(valid)
    let seed = 3
    for (let round = 0; round < 10; round++) {
      const shuffled = [...valid].sort(() => ((seed = (seed * 48271) % 2147483647) % 3) - 1)
      expect(canonicalize(build(shuffled) as unknown as JsonValue)).toBe(canonicalize(a as unknown as JsonValue))
    }
  })

  it("has a digest over the canonical index excluding the digest field", () => {
    const index = build(valid)
    expect(indexDigest(index)).toBe(index.digest)
    expect(indexDigest({ ...index, digest: "sha256:tampered" })).toBe(index.digest)
  })

  it("changes when public data changes, and not when private data changes", () => {
    const base = build(valid).digest
    const publicChange = edit("binding-figma.json", (d) => {
      ;(d.library as { [k: string]: JsonValue }).name = "Fixture Library Renamed"
    })
    const privateChange = edit("binding-figma.json", (d) => {
      ;((d.library as { [k: string]: JsonValue }).private as { [k: string]: JsonValue }).fileKey = "OTHERfileKEY000000000099"
    })
    expect(build(publicChange).digest).not.toBe(base)
    expect(build(privateChange).digest).toBe(base)
  })

  it("separates canonical contract digests from public projection digests", () => {
    const approval = {
      by: "github:fixture-reviewer",
      at: "2026-11-24",
      evidence: { kind: "pull-request-review", url: "https://github.com/example/fixture/pull/9" },
    }
    const parse = (c: string) => (parseStrictJson(c) as { ok: true; value: { [k: string]: JsonValue } }).value
    const withExtension = valid.map((i) => {
      const d = parse(i.content)
      if (i.path === "button.json") (d.props as JsonValue[]).push({ id: "prop.tone", origin: "extension", type: "boolean", approval })
      if (i.path === "binding-code.json") {
        const c = (d.components as { [k: string]: JsonValue }[])[0]!
        ;(c.props as JsonValue[]).push({
          name: "tone",
          target: { prop: "prop.tone" },
          transform: { name: "passthrough" },
          cardinality: "one-to-one",
          direction: "bidirectional",
          reversibility: "reversible",
          fidelity: "exact",
          verification: { status: "pending" },
        })
      }
      if (i.path === "binding-figma.json" || i.path === "binding-figma-acme.json") {
        const c = (d.components as { [k: string]: JsonValue }[])[0]!
        ;(c.notRepresented as JsonValue[]).push({ ref: "prop.tone", reason: "not-applicable" })
      }
      return { path: i.path, content: `${JSON.stringify(d, null, 2)}\n` }
    })
    const index = build(withExtension)
    const button = index.contracts.find((c) => c.id === "sg.component.fixture-button")!
    // The canonical digest covers the authoritative revision, approval included; the public one does not.
    expect(button.canonicalDigest).not.toBe(button.publicDigest)
    expect(JSON.stringify(index)).not.toContain("pull/9")
    for (const c of index.contracts) {
      expect(c.canonicalDigest).toMatch(/^sha256:[0-9a-f]{64}$/)
      expect(c.publicDigest).toMatch(/^sha256:[0-9a-f]{64}$/)
    }
  })

  it("is refused when validation reports errors", () => {
    const broken = loadCase(`${FIXTURES}invalid/bindings/uncovered-member`).inputs
    const r = buildMappingIndex(broken, sg)
    expect(r.ok).toBe(false)
  })

  it("isolates owners", () => {
    const shadgentic = build(valid)
    const acme = build(valid, { owner: "organization:acme", audience: "internal" })
    expect(shadgentic.bindings.map((b) => b.id)).toEqual(["sg.binding.code.fixture-react", "sg.binding.figma.fixture-library"])
    expect(acme.bindings.map((b) => b.id)).toEqual(["sg.binding.figma.acme-library"])
    expect(JSON.stringify(shadgentic)).not.toContain("acme")
    expect(JSON.stringify(acme.entries)).not.toContain("sg.binding.figma.fixture-library")
    expect(acme.entries.every((e) => e.owner === "organization:acme")).toBe(true)
  })

  it("contains no private identifiers or approval evidence", () => {
    const text = JSON.stringify(build(valid))
    expect(text).not.toMatch(/fileKey|setKey|nodeId|propertyId|"private"|"approval"|github:fixture-reviewer|pull\/1"/)
  })

  it("includes nothing for the public audience until documents are authorized", () => {
    const index = build(valid, { owner: "shadgentic:sg", audience: "public" })
    expect(index.contracts).toEqual([])
    expect(index.bindings).toEqual([])
    expect(index.audience).toBe("public")
  })
})
