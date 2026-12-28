import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { verifyOutput } from "@shadgentic/docs"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { datasetDirectory, readDataset } from "@/lib/docs/load"
import { FIXTURES, fixture, generated, site, writeOutput } from "./support"

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "sg-docs-"))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe("from internal development to public builds", () => {
  it("keeps audiences in separate directories", () => {
    expect(datasetDirectory(root, "public")).not.toBe(datasetDirectory(root, "internal"))
    expect(datasetDirectory(root, "public").endsWith("/public")).toBe(true)
  })

  it("fails closed when only an internal dataset exists", () => {
    writeOutput(datasetDirectory(root, "internal"), generated(fixture(false), "internal").files)
    expect(() => readDataset(datasetDirectory(root, "public"), "public")).toThrow(/missing/)
  })

  it("rejects internal files copied or cached into the public directory", () => {
    writeOutput(datasetDirectory(root, "public"), generated(fixture(false), "internal").files)
    expect(() => readDataset(datasetDirectory(root, "public"), "public")).toThrow(/audience|internal data/)
  })

  it("rejects a public directory mixing a public manifest with an internal dataset", () => {
    const pub = generated(fixture(true), "public")
    const int = generated(fixture(true), "internal")
    writeOutput(datasetDirectory(root, "public"), { "manifest.json": pub.files["manifest.json"], "dataset.json": int.files["dataset.json"] })
    expect(() => readDataset(datasetDirectory(root, "public"), "public")).toThrow(/audience/)
  })

  it("rejects partial or stale output whose dataset and manifest disagree", () => {
    const before = generated(fixture(true), "public")
    const after = generated(fixture(true, (n, d) => { if (n === "binding-code") d.status = "draft" }), "public")
    writeOutput(datasetDirectory(root, "public"), { "manifest.json": before.files["manifest.json"], "dataset.json": after.files["dataset.json"] })
    expect(() => readDataset(datasetDirectory(root, "public"), "public")).toThrow(/stale or partial/)
  })

  it("detects stale public output against the current contracts before every build", () => {
    const stale = generated(fixture(true), "public")
    const current = generated(fixture(true, (n, d) => { if (n === "tokens") d.tokens[0].value.literal.color.components = [0.5, 0.5, 0.5] }), "public")
    expect(verifyOutput({ ...stale.files }, current, "public").some((e) => e.includes("stale"))).toBe(true)
    const scripts = JSON.parse(readFileSync(join(site, "package.json"), "utf8")).scripts
    // Self-contained outside Turborepo (Vercel): generated types, then the public dataset, then the
    // build. The generator always verifies what it wrote (audience, freshness against a fresh
    // generation, leak scan) and exits non-zero otherwise, so a separate check would repeat it.
    // The component registry (public/r) is generated before the build, so shadcn add serves it.
    expect(scripts.build).toBe("pnpm --filter @shadgentic/contracts generate && pnpm --filter @shadgentic/docs generate && node scripts/registry.ts && next build")
  })

  it("loads a fresh public dataset with only authorized documents", () => {
    writeOutput(datasetDirectory(root, "public"), generated(fixture(true), "public").files)
    writeOutput(datasetDirectory(root, "internal"), generated(fixture(false), "internal").files)
    const docs = readDataset(datasetDirectory(root, "public"), "public")
    expect(docs.audience).toBe("public")
    expect(docs.dataset.notices).toEqual([])
    expect(docs.dataset.bindings.some((b) => b.id.includes("acme"))).toBe(false)
  })

  it("loads a dataset with pattern contracts, which the manifest lists with the other documents (Step 6g-0)", () => {
    const withPattern = [...fixture(false), ...["label", "input", "field"].map((name) => ({ path: `${name}.json`, content: readFileSync(join(FIXTURES, `${name}.json`), "utf8") }))]
    writeOutput(datasetDirectory(root, "internal"), generated(withPattern, "internal").files)
    const docs = readDataset(datasetDirectory(root, "internal"), "internal")
    expect(docs.dataset.patterns?.map((p) => p.id)).toEqual(["sg.pattern.fixture-field"])
  })
})
