import { describe, expect, it } from "vitest"
import { mappingPanel } from "../src/index.ts"
import { fixtureDataset, specificationInput } from "./support.ts"

const COMPONENT = "sg.component.fixture-button"
const parity = (binding: string) => ({
  component: COMPONENT,
  binding,
  report: {
    reportVersion: 1,
    scope: "Synthetic static parity. Not runtime or accessibility conformance.",
    coverage: { comparisons: 10 },
    value: { "match-by-value": 8, mismatch: 2 },
    dependency: { "match-by-reference": 6, "unbound-raw": 4 },
    issues: [{ part: "part.root", property: "background", value: "mismatch", dependency: "unbound-raw", assignments: 2 }],
  },
})

type Dataset = ReturnType<typeof fixtureDataset>
const panels = (d: Dataset, component: string) => {
  const c = d.components.find((x) => x.id === component)!
  return d.bindings.map((b) =>
    mappingPanel({
      component: c,
      binding: b,
      index: d.mappings.find((i) => i.bindings.some((x) => x.id === b.id))!,
      parity: d.parity.find((p) => p.binding === b.id) ?? null,
      evidence: d.evidence.find((e) => e.component === component && e.binding === b.id) ?? null,
    }),
  )
}

describe("mapping panels (synthetic authorized data)", () => {
  const d = fixtureDataset(undefined, [parity("sg.binding.code.fixture-react")])
  const [code, figma] = panels(d, COMPONENT)

  it("covers properties, states, contexts, anatomy and tokens per platform", () => {
    expect(new Set(code!.rows.map((r) => r.group))).toEqual(new Set(["property", "state", "context", "anatomy", "token"]))
    expect(new Set(figma!.rows.map((r) => r.group))).toContain("property")
    expect(figma!.binding).toMatchObject({ platform: "figma" })
  })

  it("reports fidelity, reversibility and verification independently, and never claims a match from a declaration", () => {
    for (const r of [...code!.rows, ...figma!.rows]) {
      expect(["verified-transformation", "approximation", "unverified"]).toContain(r.outcome)
      expect(r.outcome === "verified-transformation").toBe(r.verification === "verified" && r.fidelity !== "approximation")
    }
  })

  it("shows approved deviations without approval identities or evidence, apart from technical outcomes", () => {
    expect(figma!.deviations.map((x) => x.id)).toContain("dev.active-simulation")
    expect(JSON.stringify(figma)).not.toMatch(/fixture-reviewer|github\.com|approval/)
    for (const r of figma!.rows.filter((x) => x.deviation)) expect(r.outcome).not.toBe("verified-transformation")
  })

  it("attaches static parity only to its own binding, with denominators", () => {
    expect(code!.parity).toMatchObject({ totals: { value: 10, dependency: 10 }, coverage: { comparisons: 10 } })
    expect(figma!.parity).toBeNull()
  })

  it("states evidence availability, and never attaches a summary to absent evidence", () => {
    expect(code!.evidence.availability).toBe("available")
    expect(figma!.evidence).toEqual({ availability: "absent", reason: "no static evidence was provided" })
    const c = d.components.find((x) => x.id === COMPONENT)!
    const b = d.bindings.find((x) => x.id === "sg.binding.code.fixture-react")!
    const index = d.mappings.find((i) => i.bindings.some((x) => x.id === b.id))!
    const summary = d.parity.find((p) => p.binding === b.id)!
    // A summary without an availability status, or beside unsupported evidence, is not shown.
    expect(mappingPanel({ component: c, binding: b, index, parity: summary }).parity).toBeNull()
    expect(mappingPanel({ component: c, binding: b, index, parity: summary, evidence: { component: COMPONENT, binding: b.id, availability: "unsupported", reason: "x" } }).parity).toBeNull()
  })
})

describe("mapping panels (real specification, internal)", () => {
  const d = specificationInput()
  const [code, figma] = panels(d, "sg.component.button")

  it("maps every Button property, state, context and part declared by each binding", () => {
    expect(code!.binding).toMatchObject({ platform: "code", framework: "react" })
    expect(code!.rows.filter((r) => r.group === "property").map((r) => r.platform)).toEqual(expect.arrayContaining(["variant", "size"]))
    expect(figma!.rows.some((r) => r.group === "state" && r.platform === "state")).toBe(true)
    expect(figma!.notRepresented.map((n) => n.ref)).toContain("state.pressed")
    expect(figma!.platformOnly).toEqual([expect.objectContaining({ property: "state", option: "active", deviation: expect.objectContaining({ status: "approved" }) })])
    expect(JSON.stringify([code, figma])).not.toMatch(/pullrequestreview|github:/)
  })
}, 120_000)
