import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, describe, expect, it } from "vitest"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { evidenceContext } from "../src/evidence/registry.ts"
import { EVIDENCE_REGISTRY } from "../src/parity-evidence.ts"
import { removeLater } from "./support/mirror.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const created: string[] = []
afterAll(() => {
  removeLater(created)
})

describe("specification inputs parsed once per provider", () => {
  it("shares each document between components within one provider, deeply frozen", () => {
    const ctx = evidenceContext(root)
    const label = loadComponentInputs(root, "label", ctx.json)
    const badge = loadComponentInputs(root, "badge", ctx.json)
    expect(badge.configuration).toBe(label.configuration)
    expect(badge.figmaBinding).toBe(label.figmaBinding)
    expect(badge.variables).toBe(label.variables)
    expect(loadCodeInputs(root, "label", ctx.json).codeBinding).toBe(label.codeBinding)
    expect(label.configuration).toBe(ctx.configuration)
    for (const doc of [label.configuration, label.figmaBinding, label.component, label.tokenSets[0], label.snapshot]) expect(Object.isFrozen(doc)).toBe(true)
    // Deeply: a nested object cannot be changed either.
    expect(() => {
      ;(label.figmaBinding.components[0].set as Record<string, unknown>).name = "changed"
    }).toThrow(TypeError)
  })

  it("reads, for every registered component, exactly what a fresh parse reads", () => {
    const ctx = evidenceContext(root)
    for (const name of [...new Set(EVIDENCE_REGISTRY.adapters.map((a) => a.component.slice("sg.component.".length)))]) {
      let fresh: unknown
      let shared: unknown
      try {
        fresh = loadComponentInputs(root, name)
        shared = loadComponentInputs(root, name, ctx.json)
      } catch {
        fresh = loadCodeInputs(root, name)
        shared = loadCodeInputs(root, name, ctx.json)
      }
      expect(JSON.stringify(shared), name).toBe(JSON.stringify(fresh))
    }
  })

  it("never reuses a document across providers: a new provider reads the changed file, an existing one keeps its revision", () => {
    const spec = mkdtempSync(join(tmpdir(), "sg-parse-once-"))
    created.push(spec)
    for (const d of ["contracts", "bindings", "evidence"]) cpSync(join(root, d), join(spec, d), { recursive: true })
    const file = join(spec, "contracts/components/label.json")
    const before = evidenceContext(spec)
    const original = loadComponentInputs(spec, "label", before.json).component
    const changed = JSON.parse(readFileSync(file, "utf8"))
    changed.description = "changed revision"
    writeFileSync(file, JSON.stringify(changed, null, 2) + "\n")
    expect(loadComponentInputs(spec, "label", evidenceContext(spec).json).component.description).toBe("changed revision")
    expect(loadComponentInputs(spec, "label", before.json).component).toBe(original)
    expect(original.description).not.toBe("changed revision")
  })

  it("keeps the default path a fresh, unfrozen parse", () => {
    const a = loadComponentInputs(root, "label")
    const b = loadComponentInputs(root, "label")
    expect(a.configuration).not.toBe(b.configuration)
    expect(Object.isFrozen(a.configuration)).toBe(false)
  })
})
