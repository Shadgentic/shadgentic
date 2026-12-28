import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Ajv2020 } from "ajv/dist/2020.js"
import { describe, expect, it } from "vitest"
import { ARTIFACT_MANIFEST, buildArtifacts, generateDocs, scanOutput, serialize, verifyArtifacts, verifyOutput, type ParityInput } from "../src/index.ts"
import { fixture, publishAll, root } from "./support.ts"

const ok = (r: ReturnType<typeof generateDocs>) => {
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r
}
const schema = (name: string) => JSON.parse(readFileSync(join(root, "schemas", name), "utf8"))
const ajv = new Ajv2020({ strict: true, allErrors: true })
ajv.addSchema(schema("mapping-index.schema.json"))
const validateManifest = ajv.compile(schema("artifact-manifest.schema.json"))
const validateIndex = ajv.getSchema("https://shadgentic.com/schemas/docs/1/mapping-index.schema.json")!
const validateDataset = ajv.compile(schema("docs-dataset.schema.json"))

/** A synthetic parity report shaped like the engines' output, with fields that must never pass. */
const report = (binding: string): ParityInput => ({
  component: "sg.component.fixture-button",
  binding,
  report: {
    reportVersion: 1,
    scope: "Synthetic static parity. Not runtime or accessibility conformance.",
    assumptions: ["Canonical configuration."],
    coverage: { variants: 2, comparisons: 40 },
    snapshot: { capturedAt: "2026-11-24T00:00:00Z", variants: 2 },
    value: { "match-by-value": 38, mismatch: 2 },
    dependency: { "match-by-reference": 30, "unbound-raw": 10 },
    deferred: [{ context: "sg.config.axis.direction", note: "Synthetic deferral." }],
    unrepresentedClasses: ["inline-flex"],
    unsupportedSelectors: [],
    issues: [{ part: "part.root", property: "background", contract: "sg.token.semantic.primary", value: "mismatch", dependency: "unbound-raw", assignments: 2, examples: ["SECRET-EXAMPLE"], details: { delta: 0.4 }, figma: "VariableID:9:9" }],
  },
})
const PARITY = [report("sg.binding.code.fixture-react"), report("sg.binding.figma.fixture-library")]
const pub = ok(generateDocs(fixture(publishAll()), { parity: PARITY }))
const artifactFiles = Object.fromEntries(Object.entries(pub.files).filter(([p]) => p.startsWith("artifacts/")))

describe("artifacts from synthetic authorized data", () => {
  it("writes contracts, bindings and the owner's mapping index at versioned paths", () => {
    expect(pub.artifacts.artifacts.map((a) => a.path)).toEqual([
      "artifacts/v1/bindings/sg.binding.code.fixture-react/0.1.0.json",
      "artifacts/v1/bindings/sg.binding.figma.fixture-library/0.1.0.json",
      "artifacts/v1/contracts/sg.component.fixture-button/0.1.0.json",
      "artifacts/v1/contracts/sg.component.fixture-icon/0.1.0.json",
      "artifacts/v1/contracts/sg.config.fixture/0.1.0.json",
      "artifacts/v1/contracts/sg.tokenset.fixture/0.1.0.json",
      "artifacts/v1/mapping-indexes/shadgentic.sg.json",
    ])
  })

  it("keeps schema, contract and release versions distinct, with licenses and provenance", () => {
    const button = pub.artifacts.artifacts.find((a) => a.id === "sg.component.fixture-button")!
    expect(button).toMatchObject({ role: "contract", version: "0.1.0", schema: { version: "0.1.0" }, licenses: ["MIT"] })
    expect(button.schema!.uri).toMatch(/component\.schema\.json$/)
    expect(pub.artifacts.versions).toEqual({ artifactFormat: "1", mappingIndex: "0.1.0", transformVocabulary: pub.dataset.mappings[0]!.transformVocabulary, release: null })
    expect(pub.artifacts.notices.some((n) => n.startsWith("Not a release."))).toBe(true)
  })

  it("conforms to the artifact, index and dataset schemas", () => {
    expect(validateManifest(pub.artifacts), JSON.stringify(validateManifest.errors)).toBe(true)
    for (const index of pub.dataset.mappings) expect(validateIndex(index), JSON.stringify(validateIndex.errors)).toBe(true)
    expect(validateDataset(pub.dataset), JSON.stringify(validateDataset.errors)).toBe(true)
  })

  it("verifies every manifest reference against its artifact digest", () => {
    expect(verifyArtifacts(artifactFiles)).toEqual([])
    expect(verifyOutput({ ...pub.files }, pub, "public")).toEqual([])
  })

  it("is byte-identical for any input or evidence order", () => {
    const again = ok(generateDocs([...fixture(publishAll())].reverse(), { parity: [...PARITY].reverse() }))
    expect(again.files).toEqual(pub.files)
  })

  it("never contains private identifiers, approval identities, evidence URLs or source digests", () => {
    const all = Object.values(artifactFiles).join("\n")
    for (const banned of ["fixture-reviewer", "github.com/example", "approval", "VariableID", "FIXTUREfileKEY", '"private"', '"sources"']) expect(all).not.toContain(banned)
    for (const [name, text] of Object.entries(artifactFiles)) expect(scanOutput(name, text, pub.sensitive)).toEqual([])
    // Approved deviations remain visible as documented differences.
    expect(all).toContain("dev.active-simulation")
  })

  it("leaves out documents that are not authorized, and their indexes", () => {
    const partial = ok(generateDocs(fixture(publishAll(["binding-figma", "binding-code"]))))
    expect(partial.artifacts.artifacts.map((a) => a.role)).not.toContain("binding")
    expect(partial.dataset.mappings).toEqual([])
    expect(partial.artifacts.artifacts.some((a) => a.id.includes("acme"))).toBe(false)
  })

  it("is empty when nothing is published", () => {
    const none = ok(generateDocs(fixture()))
    expect(none.artifacts.artifacts).toEqual([])
    expect(Object.keys(none.files).filter((p) => p.startsWith("artifacts/"))).toEqual([ARTIFACT_MANIFEST])
    expect(none.files[ARTIFACT_MANIFEST]).not.toMatch(/sg\./)
  })
})

describe("artifact verification rejects", () => {
  const tamper = (edit: (files: Record<string, string>) => void) => {
    const files = { ...artifactFiles }
    edit(files)
    return verifyArtifacts(files)
  }
  const button = "artifacts/v1/contracts/sg.component.fixture-button/0.1.0.json"

  it("a modified artifact", () => {
    expect(tamper((f) => (f[button] = f[button]!.replace('"MIT"', '"Apache-2.0"'))).join()).toContain("does not match its manifest digest")
  })

  it("unlisted and missing artifacts", () => {
    expect(tamper((f) => (f["artifacts/v1/contracts/extra/1.0.0.json"] = "{}\n"))).toContain("artifacts/v1/contracts/extra/1.0.0.json is not listed in the manifest")
    expect(tamper((f) => delete f[button])).toContain(`${button} is listed but missing`)
  })

  it("non-canonical serialization", () => {
    expect(tamper((f) => (f[button] = JSON.stringify(JSON.parse(f[button]!)))).join()).toContain("not canonically serialized")
  })

  it("an artifact whose dependency or referenced id is not an artifact", () => {
    const errors = tamper((f) => {
      const manifest = JSON.parse(f[ARTIFACT_MANIFEST]!)
      manifest.artifacts = manifest.artifacts.filter((a: { id: string }) => a.id !== "sg.tokenset.fixture")
      delete f["artifacts/v1/contracts/sg.tokenset.fixture/0.1.0.json"]
      f[ARTIFACT_MANIFEST] = serialize(manifest)
    })
    expect(errors.some((e) => e.includes("depends on sg.tokenset.fixture, which is not an artifact"))).toBe(true)
    expect(errors.some((e) => /references sg\.token\..*which no artifact defines/.test(e))).toBe(true)
  })

  it("a public mapping index carrying a digest of unpublished source content", () => {
    const index = { ...pub.dataset.mappings[0]!, contracts: pub.dataset.mappings[0]!.contracts.map((c, i) => (i ? c : { ...c, canonicalDigest: `sha256:${"0".repeat(64)}` })) }
    const r = buildArtifacts([], [index], { audience: "public", generator: { name: "t", version: "0" }, notices: [] })
    expect(r.ok ? [] : r.errors.join()).toContain("digest of unpublished source content")
  })
})

describe("static parity summaries", () => {
  it("keep scope, denominators, results and exclusions, and drop examples, raw values and platform identifiers", () => {
    const [code] = pub.dataset.parity
    expect(code).toMatchObject({ platform: "code", scope: expect.stringContaining("Not runtime"), coverage: { comparisons: 40 }, evidence: { capturedAt: "2026-11-24T00:00:00Z" } })
    expect(code!.exclusions).toEqual({ deferred: [{ context: "sg.config.axis.direction", note: "Synthetic deferral." }], unrepresented: ["inline-flex"], unsupported: [], anatomyProblems: 0 })
    expect(code!.groups).toEqual([{ part: "part.root", property: "background", token: "sg.token.semantic.primary", value: "mismatch", dependency: "unbound-raw", assignments: 2 }])
    expect(JSON.stringify(pub.dataset.parity)).not.toMatch(/SECRET-EXAMPLE|VariableID|delta/)
  })

  it("are published only for authorized components and bindings", () => {
    const partial = ok(generateDocs(fixture(publishAll(["binding-figma"])), { parity: PARITY }))
    expect(partial.dataset.parity.map((p) => p.binding)).toEqual(["sg.binding.code.fixture-react"])
  })

  it("reject evidence for unknown documents", () => {
    const r = generateDocs(fixture(publishAll()), { parity: [{ ...PARITY[0]!, binding: "sg.binding.code.unknown" }] })
    expect(r.ok ? [] : r.errors).toEqual(["Parity evidence names unknown document sg.binding.code.unknown."])
  })
})
