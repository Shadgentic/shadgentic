import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { beforeAll, describe, expect, it } from "vitest"
import { buildButtonParity, type ButtonParity } from "../src/button-parity.ts"
import { loadButtonCode } from "../src/code/button-code.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const button = json("contracts/components/button.json")
let report: ButtonParity
const inputs = async () => ({
  configuration: json("contracts/configurations/shadgentic.json"),
  tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
  button,
  codeBinding: json("bindings/code/website.json"),
  figmaBinding: json("bindings/figma/shadgentic-library.json"),
  code: await loadButtonCode(repo),
})

beforeAll(async () => {
  report = buildButtonParity(await inputs())
}, 120_000)

describe("Button contract", () => {
  it("covers the upstream API", () => {
    const prop = (id: string) => button.props.find((p: { id: string }) => p.id === id)
    expect(prop("prop.variant")).toMatchObject({ values: ["default", "outline", "secondary", "ghost", "destructive", "link"], default: "default" })
    expect(prop("prop.size")).toMatchObject({ values: ["default", "xs", "sm", "lg", "icon", "icon-xs", "icon-sm", "icon-lg"], default: "default" })
    expect(button.apiPolicy).toBe("preserve-upstream")
  })

  it("binds every enumerated assignment's required properties", () => {
    const required = (button.required as { part: string; property: string }[]).map((r) => r.property)
    const unbound = report.issues.filter((i) => i.value === "not-represented" && i.side === "contract" && required.includes(i.property))
    expect(unbound).toEqual([])
  })
})

describe("static code parity", () => {
  it("enumerates every variant, size, color mode, direction, slot and state combination", () => {
    expect(report.coverage).toMatchObject({ variants: 6, sizes: 8, colorModes: 2, directions: 2, iconSlotCombinations: 4, stateCombinations: 96, assignments: 73728 })
    expect(report.unsupportedSelectors).toEqual([])
  })

  it("is deterministic", async () => {
    expect(JSON.stringify(buildButtonParity(await inputs()))).toBe(JSON.stringify(report))
  }, 120_000)

  it("follows upstream precedence for simultaneous states", () => {
    // Dark hover over expanded; dark outline border over focus; invalid over focus.
    const bad = report.issues.filter((i) => i.value === "mismatch" && /expanded|focus-visible/.test(i.examples.join()) && i.property !== "ring-color" && !i.examples.every((e) => e.includes("/rtl/")) && i.contract !== "sg.token.component.button.secondary.bg-hover")
    expect(bad).toEqual([])
  })

  it("separates value equivalence from dependency equivalence", () => {
    // A raw code value can match by value without any dependency on the token.
    expect(report.issues.some((i) => i.value === "match-by-value" && i.dependency === "unbound-raw")).toBe(true)
    // Button's radius reads its own token now, so the old radius.lg vs --radius finding (FC-radius) is gone.
    expect(report.issues.some((i) => i.contract === "sg.token.component.button.radius")).toBe(false)
    // After B6 the hover alpha derives from semantic.primary, which the code references.
    expect(report.issues.some((i) => i.contract === "sg.token.component.button.default.bg-hover")).toBe(false)
  })

  it("reports no code mismatch (B1 resolved: icon padding is logical, ps-/pe-) and explicit inheritance (B4, B5)", () => {
    expect(report.issues.filter((i) => i.value === "mismatch")).toEqual([])
    expect(report.value.inheritance).toBe(17408)
    expect(report.value["not-represented"] ?? 0).toBe(0)
  })

  it("shows real token-to-Button impact", () => {
    const primary = report.impact.find((i) => i.token === "sg.token.semantic.primary")!
    expect(primary.buttonBindings).toEqual(expect.arrayContaining(["binding.default-bg", "binding.default-bg-hover", "binding.link-fg"]))
  })
})
