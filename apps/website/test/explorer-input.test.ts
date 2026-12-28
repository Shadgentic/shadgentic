import { createExplorer } from "@shadgentic/explorer"
import { describe, expect, it } from "vitest"
import { publicIds } from "@/lib/docs/build-scan"
import { explorerInput } from "@/lib/docs/explorer-input"
import { fixture, generated } from "./support"

describe("token explorer browser data", () => {
  it("sends nothing to the browser when tokens are not published", () => {
    expect(explorerInput(generated(fixture(false), "public").dataset as never)).toBeNull()
  })

  it("sends only authorized dataset documents, and only what exploration needs", () => {
    const dataset = generated(fixture(true), "public").dataset as never
    const input = explorerInput(dataset)!
    const allowed = publicIds(dataset)
    const sent = JSON.stringify(input)
    for (const m of sent.matchAll(/sg\.(?:token|component|config|tokenset|binding)(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+/g)) expect(allowed.has(m[0]), m[0]).toBe(true)
    expect(input.bindings.every((b) => b.kind === "binding.code")).toBe(true)
    expect(sent).not.toMatch(/private|approval|publicDigest/)
  })

  it("explores the authorized data with the shared engine", () => {
    const explorer = createExplorer(explorerInput(generated(fixture(true), "public").dataset as never)!)
    expect(explorer.session().status().resolution.status).toBe("resolved")
  })
})
