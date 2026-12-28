import { describe, expect, it } from "vitest"
import { createExplorer } from "../src/index.ts"
import { fixtureInput } from "./support.ts"

const ex = createExplorer(fixtureInput())

describe("token explorer (synthetic data)", () => {
  it("lists every token with collection, type and namespace, and filters them", () => {
    expect(ex.tokens.length).toBeGreaterThan(5)
    expect(ex.search({ type: "color" }).every((t) => t.type === "color")).toBe(true)
    expect(ex.search({ query: "GRAY-900" }).map((t) => t.id)).toEqual(["sg.token.base.gray-900"])
    expect(ex.search({ namespace: "component", tokenSet: "sg.tokenset.fixture" }).every((t) => t.namespace === "component")).toBe(true)
  })

  it("shows definitions, provenance, licensing and only mapped CSS variables", () => {
    const d = ex.details("sg.token.base.gray-900")!
    expect(d).toMatchObject({ license: { spdx: "MIT", level: "token-set" }, cssVariable: "--base-gray-900" })
    expect(ex.details("sg.token.component.fixture-button.bg.default-hover")!.cssVariable).toBeUndefined()
  })

  it("never invents CSS variables without an authorized code binding", () => {
    const input = fixtureInput()
    const withoutCode = createExplorer({ ...input, bindings: input.bindings.filter((b) => b.kind !== "binding.code") })
    expect(withoutCode.session().previewVariables().variables).toEqual({})
    expect(withoutCode.details("sg.token.base.gray-900")!.cssVariable).toBeUndefined()
  })

  it("resolves through the shared engine with complete paths", () => {
    const s = ex.session()
    expect(s.resolve("sg.token.component.fixture-button.bg.default")).toMatchObject({ status: "resolved", css: "color(srgb 0.09 0.09 0.09 / 1)" })
    expect(s.path("sg.token.component.fixture-button.bg.default").map((p) => p.kind)).toEqual(["alias", "literal"])
    const path = s.path("sg.token.component.fixture-button.bg.default-hover")
    expect(path[0]).toMatchObject({ kind: "derive", references: ["sg.token.base.gray-900"] })
    expect(path[0]!.branches![0]!.map((p) => p.kind)).toEqual(["literal"])
  })

  it("reports unresolved values with diagnostics and no fallback", () => {
    // Edited after validation: the explorer must still never substitute a value.
    const input = fixtureInput()
    input.tokenSets[0]!.document.tokens.push({ id: "sg.token.broken", type: "color", tier: "semantic", value: { derive: { op: "alpha", args: [{ ref: "sg.token.base.gray-900" }, { number: 2 }] } } })
    const broken = createExplorer(input)
    const r = broken.session().resolve("sg.token.broken")
    expect(r).toMatchObject({ status: "unresolved" })
    expect("value" in r).toBe(false)
    expect(broken.session().status().resolution).toMatchObject({ status: "unresolved", unresolved: 1 })
  })

  it("shows direct and transitive dependencies, dependents and component bindings", () => {
    const r = ex.relations("sg.token.base.gray-900")
    expect(r.transitiveDependents).toEqual(expect.arrayContaining(["sg.token.component.fixture-button.bg.default", "sg.token.component.fixture-button.bg.default-hover"]))
    expect(r.componentBindings.length).toBeGreaterThan(0)
    expect(r.cssVariables.map((c) => c.variable)).toContain("--base-gray-900")
  })
})

describe("configuration controls (synthetic data)", () => {
  it("generates axes from the dataset and disables unconfigured placeholders", () => {
    expect(ex.axes.map((a) => a.id)).toContain("sg.config.axis.style")
    expect(ex.validate({ "sg.config.axis.direction": "sg.config.direction.rtl" })[0]).toContain("not a selectable axis")
    expect(ex.validate({ "sg.config.axis.style": "sg.config.style.nope" })[0]).toContain("not a value")
  })

  it("refuses unconfigured placeholder modes", () => {
    const input = fixtureInput()
    input.configuration!.document.axes.find((a: { id: string }) => a.id === "sg.config.axis.style").values.push({ id: "sg.config.style.fixture-b", title: "Custom", verification: "unconfigured" })
    const placeholder = createExplorer(input)
    expect(placeholder.axes.find((a) => a.id === "sg.config.axis.style")!.values[1]!.disabled).toBe(true)
    expect(() => placeholder.session({ "sg.config.axis.style": "sg.config.style.fixture-b" })).toThrow(/placeholder/)
  })

  it("never infers combination verification from individually verified axis values", () => {
    // Both style values individually carry verified evidence; their combination still has none.
    const input = fixtureInput()
    input.configuration!.document.axes
      .find((a: { id: string }) => a.id === "sg.config.axis.style")
      .values.push({ id: "sg.config.style.fixture-b", title: "B", verification: "verified", evidence: [{ scope: "token-value-parity", platform: "code", basis: "Synthetic." }] })
    const verified = createExplorer(input)
    const status = verified.session({ "sg.config.axis.style": "sg.config.style.fixture-b" }).status()
    expect(status.staticParity.status).toBe("none")
    expect(status.runtime.status).toBe("pending")
    expect(verified.session().status()).toMatchObject({ implementation: { status: "supported" }, staticParity: { status: "canonical-configuration-only" } })
  })
})
