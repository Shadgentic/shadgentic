import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"
import { site } from "./support"

const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : /\.(ts|tsx)$/.test(n) ? [join(dir, n)] : []))
const sources = files(join(site, "src")).map((f) => ({ path: relative(site, f), text: readFileSync(f, "utf8") }))

describe("website boundaries", () => {
  it("never reads the specification, validation internals, evidence or internal outputs", () => {
    for (const s of sources) {
      expect(s.text, s.path).not.toMatch(/packages\/specification|@shadgentic\/(specification|validation|tokens)|evidence\/|generated\/internal/)
    }
  })

  it("reads generated documentation data in one place only", () => {
    expect(sources.filter((s) => s.text.includes("packages/docs/generated")).map((s) => s.path)).toEqual(["src/lib/docs/load.ts"])
  })

  it("keeps examples, guidance and preview adapters free of specification facts", () => {
    for (const s of sources.filter((x) => x.path.startsWith("src/examples/") || x.path.startsWith("src/content/") || x.path.startsWith("src/previews/"))) {
      expect(s.text, s.path).not.toMatch(/sg\.(token|component|config)\.|oklch\(|#[0-9a-fA-F]{6}\b|\d+px/)
    }
  })
})
