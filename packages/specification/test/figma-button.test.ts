import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { loadFigmaState } from "../src/bootstrap.ts"
import { buildFigmaButtonParity, createFigmaEvaluator } from "../src/figma-button.ts"
import { buttonFindings } from "../src/figma-findings.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const inputs = () => ({
  configuration: json("contracts/configurations/shadgentic.json"),
  tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
  button: json("contracts/components/button.json"),
  figmaBinding: json("bindings/figma/shadgentic-library.json"),
  variables: loadFigmaState(root),
  component: json("evidence/figma/components/button.snapshot.json"),
})
const report = buildFigmaButtonParity(inputs())

describe("Figma Button snapshot", () => {
  it("is complete: every variant property combination exactly once", () => {
    const c = inputs().component
    const props = c.componentSet.properties
    const options = ["variant", "size", "state", "dir"].map((k) => props[k].variantOptions as string[])
    const expected = options.reduce((n, o) => n * o.length, 1)
    const combos = new Set(c.variants.map((v: { props: Record<string, string> }) => ["variant", "size", "state", "dir"].map((k) => v.props[k]).join("|")))
    expect(c.variants).toHaveLength(576)
    expect(expected).toBe(576)
    expect(combos.size).toBe(576)
    expect(c.completeness.unresolvedVariables).toBe(0)
  })

  it("keeps Figma identifiers in private objects only", () => {
    const c = inputs().component
    const publicPart = JSON.stringify({ ...c, componentSet: { ...c.componentSet, private: undefined }, variants: c.variants.map((v: { private: unknown }) => ({ ...v, private: undefined })) })
    expect(publicPart).not.toMatch(/VariableID:|"\d+:\d+"/)
  })
})

describe("Figma Button parity", () => {
  it("compares all 576 variants with valid anatomy, slots and logical direction", () => {
    expect(report.coverage.variants).toBe(576)
    expect(report.anatomy.problems).toEqual([])
  })

  it("is deterministic", () => {
    expect(JSON.stringify(buildFigmaButtonParity(inputs()))).toBe(JSON.stringify(report))
  })

  it("separates approximations, inheritance, unsupported capabilities and mismatches", () => {
    // Against the recorded Figma state (capture plus agreed values) no value differs from the contract.
    expect(report.value).toEqual({ approximation: 2080, inheritance: 1216, "match-by-value": 33216, "not-represented": 384, unsupported: 960 })
    // The destructive and invalid colors reference the alpha/destructive variables, as the contract does (2026-12-18).
    // The lg, icon-lg and icon-sm icon sizes are bound to Button's per-style icon-size variables (2026-12-21).
    expect(report.dependency).toEqual({ "different-reference": 80, "different-structure": 4032, "match-by-reference": 27424, "unbound-raw": 2032 })
    expect(report.issues.filter((i) => i.value === "unsupported").map((i) => i.property).sort()).toEqual(["pointer-events", "translate-y"])
    expect(report.issues.find((i) => i.value === "inheritance" && i.figma === "Style/button/outline/fg")).toBeDefined()
    expect(report.issues.find((i) => i.contract === "sg.token.component.button.destructive.bg")).toMatchObject({ value: "approximation", dependency: "match-by-reference" })
  })

  it("reports Figma padding as a composite of frame padding and label inset", () => {
    expect(report.issues.find((i) => i.property === "padding-inline-end" && i.dependency === "different-structure")).toBeDefined()
  })

  it("proposes Figma corrections without applying them", () => {
    const evaluator = createFigmaEvaluator(inputs())
    const { findings, proposals } = buttonFindings(inputs().component, inputs().variables, inputs().button, report.issues, (t, m) => {
      const r = evaluator.resolvers[m](t)
      return r.status === "resolved" && r.value.type === "color" ? r.value.color : undefined
    })
    expect(findings.map((f) => [f.id, f.status])).toEqual([
      ["D1", "resolved"],
      ["D2", "resolved-in-figma"],
      ["D3", "simulation (proposed deviation dev.button-active-simulation)"],
      ["D7", "unresolved (deferred to Step 5)"],
      ["D8", "unresolved (no Figma change)"],
      ["D10", "unresolved (Step 8)"],
      ["D13", "partially resolved"],
    ])
    expect(proposals.map((p) => p.id)).toEqual(["FC-D3", "FC-expanded", "FC-radius"])
    expect(proposals.every((p) => p.applied === false && p.status === "proposed")).toBe(true)
  })
})
