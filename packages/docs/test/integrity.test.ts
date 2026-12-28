import { spawnSync } from "node:child_process"
import { readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { Ajv2020 } from "ajv/dist/2020.js"
import { beforeAll, describe, expect, it } from "vitest"
import { generateDocs, scanOutput, verifyOutput } from "../src/index.ts"
import { fixture, publishAll, root, specification } from "./support.ts"

const ok = (r: ReturnType<typeof generateDocs>) => {
  if (!r.ok) throw new Error(r.errors.join("\n"))
  return r
}
const ajv = new Ajv2020({ strict: true, allErrors: true })
const datasetSchema = JSON.parse(readFileSync(join(root, "schemas/docs-dataset.schema.json"), "utf8"))
ajv.addSchema(JSON.parse(readFileSync(join(root, "schemas/mapping-index.schema.json"), "utf8")))
ajv.addSchema(datasetSchema)
const validateDataset = ajv.getSchema(datasetSchema.$id)!
const validateManifest = ajv.compile(JSON.parse(readFileSync(join(root, "schemas/docs-manifest.schema.json"), "utf8")))

// Full-specification generations are computed once and shared: each audience in two input
// orders. Determinism, schema conformance, resolution and authorization all run against them.
type Ok = Extract<ReturnType<typeof generateDocs>, { ok: true }>
const full = {} as Record<"public" | "internal", { forward: Ok; reversed: Ok }>
beforeAll(() => {
  const inputs = specification()
  for (const audience of ["public", "internal"] as const) {
    full[audience] = { forward: ok(generateDocs(inputs, { audience })), reversed: ok(generateDocs([...inputs].reverse(), { audience })) }
  }
}, 120_000)

describe("determinism (full specification)", () => {
  it("produces byte-identical outputs for any input order", () => {
    for (const audience of ["public", "internal"] as const) expect(full[audience].reversed.files).toEqual(full[audience].forward.files)
  }, 60_000)

  it("conforms to the dataset and manifest schemas for both audiences", () => {
    for (const audience of ["public", "internal"] as const) {
      const r = full[audience].forward
      expect(validateDataset(JSON.parse(r.files["dataset.json"])), JSON.stringify(validateDataset.errors)).toBe(true)
      expect(validateManifest(JSON.parse(r.files["manifest.json"])), JSON.stringify(validateManifest.errors)).toBe(true)
    }
  }, 60_000)

  it("resolves tokens with the shared engine and keeps token-level licenses", () => {
    const r = full.internal.forward
    expect(r.dataset.tokens.every((t) => t.resolved !== null)).toBe(true)
    expect(r.dataset.tokens.find((t) => t.id === "sg.token.base.color.red.600")).toMatchObject({ license: { spdx: "MIT", level: "token" }, resolved: { light: { space: "oklch" } } })
  }, 60_000)

  it("publishes the whole real specification, as internally, and leaks nothing", () => {
    // Every document is published under MIT (OI-004 resolved), so the public generation holds what the internal one does.
    expect(full.public.forward.manifest.documents).toEqual(full.internal.forward.manifest.documents)
    expect(full.public.forward.dataset.tokens.length).toBe(full.internal.forward.dataset.tokens.length)
    // One artifact per document and per mapping index: legitimate component expansion changes the count.
    for (const r of [full.public.forward, full.internal.forward]) expect(r.artifacts.artifacts).toHaveLength(r.manifest.documents.length + r.dataset.mappings.length)
    for (const r of [full.public.forward, full.internal.forward]) for (const [name, text] of Object.entries(r.files)) expect(scanOutput(name, text, r.sensitive)).toEqual([])
  }, 60_000)
})

describe("cache and audience isolation", () => {
  const pub = ok(generateDocs(fixture(publishAll())))
  const int = ok(generateDocs(fixture(publishAll()), { audience: "internal" }))

  it("keys caches by audience", () => {
    expect(pub.manifest.cacheKey).not.toBe(int.manifest.cacheKey)
  })

  it("accepts fresh public output", () => {
    expect(verifyOutput({ ...pub.files }, pub, "public")).toEqual([])
  })

  it("rejects internal output in a public build", () => {
    const errors = verifyOutput({ ...int.files }, pub, "public")
    expect(errors.some((e) => e.includes('audience "internal"'))).toBe(true)
    expect(errors.some((e) => e.includes("contains internal data"))).toBe(true)
  })

  it("rejects a stale or cached dataset", () => {
    const changed = ok(generateDocs(fixture((n, d) => { publishAll()(n, d); if (n === "tokens") d.tokens[0].value.literal.color.components = [0.5, 0.5, 0.5] })))
    expect(verifyOutput({ ...pub.files }, changed, "public").some((e) => e.includes("stale"))).toBe(true)
  })

  it("rejects extra files in an output directory", () => {
    expect(verifyOutput({ ...pub.files, "extra.json": "{}" }, pub, "public")[0]).toContain("expected exactly")
  })
})

describe("CLI wrapper", () => {
  const cli = (args: string[], env: Record<string, string> = {}) =>
    spawnSync(process.execPath, [join(root, "scripts/generate.ts"), ...args], { env: { ...process.env, CI: "", VERCEL: "", ...env }, encoding: "utf8" })

  it("refuses internal output in CI and on Vercel (defense in depth)", () => {
    expect(cli(["--audience", "internal"], { CI: "1" }).status).toBe(2)
    expect(cli(["--audience", "internal"], { VERCEL: "1" }).status).toBe(2)
  })

  // One CLI run per test, in order: the public output written first is the state the internal run
  // must leave untouched and the final check verifies.
  const publicDataset = join(root, "generated/public/dataset.json")
  let before = ""
  let mtime = 0

  it("writes each audience to its own directory without touching the other: public output", () => {
    expect(cli([]).status).toBe(0)
    before = readFileSync(publicDataset, "utf8")
    mtime = statSync(publicDataset).mtimeMs
  }, 120_000)

  it("writes each audience to its own directory without touching the other: internal output leaves public untouched", () => {
    expect(before).not.toBe("")
    expect(cli(["--audience", "internal"]).status).toBe(0)
    expect(readFileSync(publicDataset, "utf8")).toBe(before)
    expect(statSync(publicDataset).mtimeMs).toBe(mtime)
  }, 120_000)

  it("writes each audience to its own directory without touching the other: public output stays fresh", () => {
    expect(before).not.toBe("")
    expect(cli(["--check"]).status).toBe(0)
  }, 120_000)
})
