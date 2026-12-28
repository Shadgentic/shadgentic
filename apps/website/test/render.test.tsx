import { readFileSync } from "node:fs"
import { join } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { ComponentDocPage } from "@/components/docs/component-page"
import { AccessibilitySection, AnatomySection, PropertiesSection, StatesSection, TokenBindingsSection, VariantsSection } from "@/components/docs/sections"
import { PlatformMappingsSection } from "@/components/docs/mappings"
import type { PreviewAdapter } from "@/components/docs/previews"
import { examples } from "@/examples"
import { buttonPreview } from "@/previews/button"
import type { LoadedDocs } from "@/lib/docs/types"
import { fixture, generated } from "./support"

const docs = (published: boolean, audience: "public" | "internal"): LoadedDocs => {
  const r = generated(fixture(published), audience)
  return { audience, dataset: r.dataset as never, manifest: r.manifest as never }
}
const Guidance = () => <p>Authored guidance text.</p>
/** A preview adapter for the fixture Button (synthetic; the fixture has no inline-end icon). */
const fixtureButton: PreviewAdapter = { ...buttonPreview, component: "fixture-button", anatomy: { ...buttonPreview.anatomy!, parts: ["part.icon-start", "part.label"] } }

describe("component documentation page", () => {
  it("shows only the unpublished notice in a public build", () => {
    const html = renderToStaticMarkup(<ComponentDocPage slug="fixture-button" title="Button" docs={docs(false, "public")} Guidance={Guidance} examples={{}} />)
    expect(html).toContain("documentation is not yet published")
    for (const absent of ["Properties", "Token bindings", "Usage examples", "Authored guidance text", "sg.component", "Internal preview"]) expect(html).not.toContain(absent)
  })

  it("marks every internal page as unpublished", () => {
    const html = renderToStaticMarkup(<ComponentDocPage slug="missing" title="Button" docs={docs(false, "internal")} Guidance={Guidance} examples={{}} />)
    expect(html).toContain("Internal preview with unpublished specification data")
    expect(html).toContain("Internal · unpublished")
  })

  it("renders specification sections from the dataset only", () => {
    const d = docs(true, "public")
    const component = d.dataset.components.find((c) => c.id === "sg.component.fixture-button")!
    const props = { component, dataset: d.dataset, preview: fixtureButton }
    const html = [PropertiesSection, VariantsSection, StatesSection, AnatomySection, AccessibilitySection, TokenBindingsSection].map((S) => renderToStaticMarkup(<S {...props} />)).join("")
    for (const value of component.document.props.find((p: { id: string }) => p.id === "prop.variant").values) expect(html).toContain(value)
    // What supports each section, without claiming more: live previews, and browser accessibility checks.
    for (const text of ["From the specification", "Live", "Checked in browsers"]) expect(html).toContain(text)
    expect(html).not.toContain("Mismatch")
    expect(html).toContain("sg.token.component.fixture-button.bg.default")
    expect(html).toContain('data-slot="button"')
  })

  it("renders Figma and React mapping panels with separate evidence and no approval identities", () => {
    const r = generated(fixture(true), "public", [
      {
        component: "sg.component.fixture-button",
        binding: "sg.binding.code.fixture-react",
        report: { reportVersion: 1, scope: "Synthetic static parity.", coverage: { comparisons: 4 }, value: { "match-by-value": 3, mismatch: 1 }, dependency: { "unbound-raw": 4 }, deferred: [{ context: "sg.config.axis.direction", note: "Deferred." }], issues: [] },
      },
    ])
    const component = r.dataset.components.find((c) => c.id === "sg.component.fixture-button")!
    const html = renderToStaticMarkup(<PlatformMappingsSection component={component as never} dataset={r.dataset as never} />)
    for (const text of ["In Figma and code", "In Figma", "In React", "Same value", "Fixed value", "Declared", "Not needed", "How this was checked", "Static parity", "denominator 4", "75.0%", "Deferred", "by reading it", "Evidence available", "No evidence", "Nothing is verified"]) expect(html).toContain(text)
    for (const absent of ["fixture-reviewer", "github.com", "approval", "VariableID", "FIXTUREfileKEY"]) expect(html).not.toContain(absent)
  })

  it("has an example module for every Button example, and no others", () => {
    // The example ids are public contract fields; reading them needs no full generation.
    const button = JSON.parse(readFileSync(join(__dirname, "../../../packages/specification/contracts/components/button.json"), "utf8"))
    expect(Object.keys(examples.button).sort()).toEqual([...(button.examples as string[])].sort())
  })
})
