import { existsSync, readdirSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { loadFigmaState } from "../src/bootstrap.ts"
import { buildReport, type ReportInputs } from "../src/report.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const inputs = (): ReportInputs => ({
  snapshot: loadFigmaState(root),
  configuration: json("contracts/configurations/shadgentic.json"),
  tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
  figmaBinding: json("bindings/figma/shadgentic-library.json"),
  codeBinding: json("bindings/code/website.json"),
  globalsCss: readFileSync(join(repo, "apps/website/src/app/globals.css"), "utf8"),
  tailwindThemeCss: readFileSync(createRequire(join(repo, "apps/website/package.json")).resolve("tailwindcss/theme.css"), "utf8"),
  upstreamReproduced: { files: 37, verified: 37 },
  componentSource: (component) => {
    for (const dir of ["ui", "ai-elements"]) {
      const path = `apps/website/src/components/${dir}/${component}.tsx`
      if (existsSync(join(repo, path))) return { path, text: readFileSync(join(repo, path), "utf8") }
    }
    return undefined
  },
  d5Audit: json("evidence/figma/usage/destructive-foreground.json"),
  shadcnOptions: json("evidence/upstream/shadcn-options.json"),
})

describe("token report", () => {
  it("is deterministic", () => {
    expect(JSON.stringify(buildReport(inputs()))).toBe(JSON.stringify(buildReport(inputs())))
  }, 60_000)

  it("backs every verified claim with evidence", () => {
    expect(buildReport(inputs()).claimErrors).toEqual([])
  }, 60_000)

  it("finds every Figma colour, radius, font and menu option equal to shadcn's", () => {
    const options = buildReport(inputs()).optionParity
    expect(options.length).toBe(45)
    expect(options.filter((o) => o.mismatchCount)).toEqual([])
  }, 60_000)

  it("rejects a verified claim without evidence", () => {
    const i = inputs()
    const style = (i.configuration.axes as { id: string; values: { id: string; verification: string }[] }[]).find((a) => a.id === "sg.config.axis.style")!
    style.values.find((v) => v.id === "sg.config.style.nova")!.verification = "verified"
    expect(buildReport(i).claimErrors).toEqual([expect.stringContaining("sg.config.style.nova is declared verified without scoped evidence")])
    const nova = style.values.find((v) => v.id === "sg.config.style.nova")! as Record<string, unknown>
    // Code evidence is supported only where globals.css comparisons depend on the value: nova has
    // them (components that read their tokens, such as Accordion); vega, which the site doesn't ship, has none.
    nova.evidence = [{ scope: "token-value-parity", platform: "code", basis: "x" }]
    expect(buildReport(i).claimErrors).toEqual([])
    const vega = style.values.find((v) => v.id === "sg.config.style.vega")! as Record<string, unknown>
    const vegaWas = vega.verification
    vega.verification = "verified"
    vega.evidence = [{ scope: "token-value-parity", platform: "code", basis: "x" }]
    expect(buildReport(i).claimErrors).toEqual([expect.stringContaining("sg.config.style.vega: token-value-parity/code evidence is not supported")])
    vega.verification = vegaWas
    delete vega.evidence
    nova.evidence = [{ scope: "component-parity", platform: "figma", basis: "x" }]
    expect(buildReport(i).claimErrors).toEqual([expect.stringContaining("no component-parity evidence for figma")])
  }, 60_000)

  it("rejects unconfigured for a mode that is not a placeholder, and reports equivalence separately", () => {
    const i = inputs()
    const radius = (i.configuration.axes as { id: string; values: { id: string; verification: string }[] }[]).find((a) => a.id === "sg.config.axis.radius")!
    radius.values.find((v) => v.id === "sg.config.radius.medium")!.verification = "unconfigured"
    const r = buildReport(i)
    expect(r.claimErrors).toEqual([expect.stringContaining("sg.config.radius.medium is declared unconfigured")])
    expect(buildReport(inputs()).equivalences).toEqual([expect.objectContaining({ value: "sg.config.radius.medium", equivalentTo: "sg.config.radius.default" })])
  }, 60_000)

  it("separates value parity from dependency structure", () => {
    const r = buildReport(inputs())
    const issue = r.parity.figma.light.issues.find((x) => x.token === "sg.token.semantic.component.button.destructive.bg")
    // The destructive button background references alpha/destructive/10 in Figma, as the contract does (2026-12-18).
    expect(issue).toMatchObject({ value: "approximation", dependency: "match-by-reference" })
    // B3: Figma's secondary hover literal now holds the canonical color-mix (FC-9, 2026-12-17): no mismatch remains.
    expect(r.parity.figma.light.issues.filter((x) => x.value === "mismatch")).toEqual([])
  }, 60_000)

  it("keeps D4 and D5 unresolved", () => {
    const d = buildReport(inputs()).discrepancies
    expect(d.find((x) => x.id === "D4")?.status).toBe("unresolved")
    expect(d.find((x) => x.id === "D5")?.status).toBe("provisional-extension")
    expect(d.find((x) => x.id === "I1")?.status).toBe("unconfirmed")
  }, 60_000)
})
