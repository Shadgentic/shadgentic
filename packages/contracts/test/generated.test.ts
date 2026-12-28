import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const root = fileURLToPath(new URL("..", import.meta.url))

describe("generated types", () => {
  it("match the JSON Schemas exactly", () => {
    const r = spawnSync(process.execPath, ["scripts/generate-types.ts", "--check"], { cwd: root, encoding: "utf8" })
    expect(r.status, r.stderr).toBe(0)
  }, 60_000)

  it("carry the Figma anatomy mapping from the schema", () => {
    const types = readFileSync(`${root}src/generated/binding-figma.d.ts`, "utf8")
    for (const name of ["anatomy?: PartRepresentation[]", "export interface LayerRepresentation", "identity?: {", "reference: (\"visible\" | \"characters\" | \"mainComponent\")"]) expect(types).toContain(name)
  })
})
