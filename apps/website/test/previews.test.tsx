import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { ComponentDocPage } from "@/components/docs/component-page"
import { checkRoute } from "@/components/docs/component-route"
import type { PreviewAdapter } from "@/components/docs/previews"
import { AnatomySection, StatesSection, VariantsSection } from "@/components/docs/sections"
import type { LoadedDocs } from "@/lib/docs/types"
import { documented } from "@/content/components"
import { examples } from "@/examples"
import { PREVIEW_COMPONENTS, SAMPLE_COMPONENTS } from "@/previews/registry"
import { fixture, generated } from "./support"

// Fixture documents are arbitrary contract JSON edited in place by tests.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>
const Guidance = () => <p>Authored guidance text.</p>

/** The synthetic fixture dataset, with the fixture Icon contract edited into the shape under test. */
const docs = (audience: "public" | "internal", published: boolean, icon: (d: Doc) => void = () => {}): LoadedDocs => {
  const r = generated(fixture(published, (name, d) => name === "icon" && icon(d)), audience)
  return { audience, dataset: r.dataset as never, manifest: r.manifest as never }
}
const page = (d: LoadedDocs, preview?: PreviewAdapter) => renderToStaticMarkup(<ComponentDocPage slug="fixture-icon" title="Icon" docs={d} Guidance={Guidance} examples={{}} preview={preview} />)
const component = (d: LoadedDocs) => d.dataset.components.find((c) => c.id === "sg.component.fixture-icon")!

/** A multi-part fixture: a tone property (no variant or size), an attribute state and three parts. */
const multiPart = (d: Doc) => {
  d.props = [{ id: "prop.tone", type: "enum", values: ["calm", "loud"], default: "calm", origin: "upstream" }]
  d.states = [{ id: "state.selected", kind: "semantic" }, { id: "state.hover", kind: "interaction" }]
  d.parts = [
    { id: "part.root", role: "element", cardinality: "1" },
    { id: "part.marker", role: "slot", cardinality: "0..1" },
    { id: "part.text", role: "content", cardinality: "1" },
  ]
}
const chip: PreviewAdapter = {
  component: "fixture-icon",
  matrix: { rows: "prop.tone", render: (v) => <span data-preview-cell={v["prop.tone"]}>chip {v["prop.tone"]}</span> },
  states: { across: "prop.tone", render: { "state.selected": (v) => <span data-selected={v}>selected</span>, "state.absent-from-contract": () => <span>never</span> } },
  anatomy: { parts: ["part.marker", "part.text"], render: () => <span data-composed="">• text</span> },
}

describe("component preview adapters", () => {
  it("renders a component without variant or size from its own contract properties", () => {
    const html = page(docs("internal", false, multiPart), chip)
    expect(html).toContain("Tones")
    expect(html).toContain("for every tone in the contract")
    for (const v of ["calm", "loud"]) expect(html).toContain(`data-preview-cell="${v}"`)
    expect(html).toContain('href="#variants"')
    expect(html).not.toContain('href="#previews"')
  })

  it("renders multi-part compositions and only the states the contract defines", () => {
    const d = docs("internal", false, multiPart)
    const props = { component: component(d), dataset: d.dataset, preview: chip }
    const anatomy = renderToStaticMarkup(<AnatomySection {...props} />)
    expect(anatomy).toContain("data-composed")
    expect(anatomy).toContain("marker · text")
    const states = renderToStaticMarkup(<StatesSection {...props} />)
    expect(states).toContain('data-selected="calm"')
    expect(states).toContain('data-selected="loud"')
    expect(states).toContain("Live only.")
    expect(states).not.toContain("never")
  })

  it("says explicitly when no preview adapter is registered, and renders no preview", () => {
    const html = page(docs("internal", false, multiPart))
    expect(html).toContain("No live preview is registered for Fixture")
    expect(html).toContain("nothing is verified at runtime")
    expect(html).toContain("Not demonstrated.")
    expect(html).toContain('href="#previews"')
    expect(html).not.toContain('href="#variants"')
    expect(html).not.toContain("data-preview-cell")
    // The contract sections still render.
    for (const text of ["Properties", "States", "Anatomy", "Token bindings"]) expect(html).toContain(text)
  })

  it("renders a parts-only component with an adapter that has no matrix", () => {
    const html = page(docs("internal", false), { component: "fixture-icon" })
    expect(html).not.toContain('href="#variants"')
    expect(html).not.toContain("No live preview is registered")
    expect(html).toContain("Anatomy")
  })

  it("fails on adapters the contract does not support", () => {
    const d = docs("internal", false, multiPart)
    const props = { component: component(d), dataset: d.dataset }
    expect(() => renderToStaticMarkup(<VariantsSection {...props} preview={{ ...chip, matrix: { rows: "prop.variant", render: () => null } }} />)).toThrow(/prop\.variant is not an enumerated property of sg\.component\.fixture-icon/)
    expect(() => renderToStaticMarkup(<VariantsSection {...props} preview={{ ...chip, matrix: { rows: "prop.tone", columns: "prop.size", render: () => null } }} />)).toThrow(/prop\.size is not an enumerated property/)
    expect(() => renderToStaticMarkup(<AnatomySection {...props} preview={{ ...chip, anatomy: { parts: ["part.text", "part.icon-end"], render: () => null } }} />)).toThrow(/part\.icon-end not in sg\.component\.fixture-icon/)
  })

  it("renders nothing from an adapter for unpublished output", () => {
    const html = page(docs("public", false, multiPart), { ...chip, sample: () => <span>sample</span> })
    expect(html).toContain("documentation is not yet published")
    for (const absent of ["data-preview-cell", "data-composed", "data-selected", "sample", "sg.component", "No live preview"]) expect(html).not.toContain(absent)
  })
})

describe("preview registry and component routes (OI-006)", () => {
  const src = join(__dirname, "../src")
  const routeDirs = readdirSync(join(src, "app/docs/components"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  const adapterOf = async (slug: string) => Object.values(await import(`../src/previews/${slug}.tsx`)).find((v): v is PreviewAdapter => typeof v === "object" && v !== null && "component" in v)

  it("rejects an undocumented slug, another component's adapter and a preview the registry does not list, fail-closed", () => {
    expect(() => checkRoute("chip", undefined)).toThrow(/no documented component "chip"/)
    expect(() => checkRoute("constructor", undefined)).toThrow(/no documented component "constructor"/)
    expect(() => checkRoute("button", { component: "badge" })).toThrow(/"button" passes the preview adapter of "badge"/)
    expect(() => checkRoute("button", undefined)).toThrow(/listed in the preview registry but passes no adapter/)
    expect(() => checkRoute("button", { component: "button" })).not.toThrow()
  })

  it("has exactly one static route per documented component, and no dynamic or orphaned route", () => {
    expect([...routeDirs].sort()).toEqual(Object.keys(documented).sort())
  })

  it("lists each previewed component once, in the order of the documented components, with no orphaned preview module", () => {
    expect(new Set(PREVIEW_COMPONENTS).size).toBe(PREVIEW_COMPONENTS.length)
    expect(PREVIEW_COMPONENTS).toEqual(["button", "separator", "label", "badge", "kbd", "skeleton", "spinner", "alert", "card", "avatar", "aspect-ratio", "empty", "item", "input", "textarea", "checkbox", "switch", "radio-group", "slider", "progress", "toggle", "toggle-group", "field", "input-group", "button-group", "native-select", "input-otp", "collapsible", "accordion", "tabs", "breadcrumb", "pagination", "table", "scroll-area", "calendar", "resizable", "carousel", "tooltip", "popover", "hover-card", "dialog", "alert-dialog", "sheet", "drawer", "dropdown-menu", "context-menu", "menubar", "select", "combobox", "command", "navigation-menu", "toast", "sonner", "message", "bubble", "marker", "attachment", "trace", "code-block", "questionnaire", "message-scroller", "chart", "sidebar", "direction"])
    const modules = readdirSync(join(src, "previews")).filter((f) => f.endsWith(".tsx")).map((f) => f.replace(/\.tsx$/, ""))
    expect(modules.sort()).toEqual([...PREVIEW_COMPONENTS].sort())
  })

  it("each route imports only its own adapter and demos, by literal paths, and registers its own slug", () => {
    for (const slug of routeDirs) {
      const page = readFileSync(join(src, `app/docs/components/${slug}/page.tsx`), "utf8")
      const imports = [...page.matchAll(/from "([^"]+)"/g)].map((m) => m[1])
      expect(imports, slug).toEqual(["@/components/docs/component-route", `@/examples/${slug}/demos`, ...(PREVIEW_COMPONENTS.includes(slug) ? [`@/previews/${slug}`] : [])])
      expect(page, slug).toMatch(new RegExp(`componentRoute\\("${slug}", `))
      expect(page, slug).not.toMatch(/import\(/)
    }
  })

  it("keeps executable previews and demos out of every shared module: only routes and the token page import them", () => {
    const shared = ["components/docs/component-route.tsx", "components/docs/component-page.tsx", "components/docs/sections.tsx", "components/docs/examples.tsx", "components/docs/previews.ts", "examples/index.ts", "previews/registry.ts", "content/components/index.ts"]
    for (const f of shared) {
      const text = readFileSync(join(src, f), "utf8")
      expect(text, f).not.toMatch(/from "@\/previews\/(?!registry")|from "@\/examples\/[a-z-]+\/|from "\.\/[a-z-]+\/demos"|import\(/)
    }
    expect([...readFileSync(join(src, "app/docs/tokens/page.tsx"), "utf8").matchAll(/from "@\/previews\/([a-z-]+)"/g)].map((m) => m[1])).toEqual([...SAMPLE_COMPONENTS])
  })

  it("registers one adapter per previewed component, whose axes, states and parts exist in its contract; only the listed adapters have a token sample", async () => {
    const sampled: string[] = []
    for (const slug of PREVIEW_COMPONENTS) {
      const adapter = (await adapterOf(slug))!
      expect(adapter.component).toBe(slug)
      if (adapter.sample) sampled.push(slug)
      // Public contract fields only; reading them needs no generation.
      const contract = JSON.parse(readFileSync(join(__dirname, `../../../packages/specification/contracts/components/${adapter.component}.json`), "utf8"))
      const props = new Map(((contract.props ?? []) as Doc[]).map((p) => [p.id, p]))
      for (const axis of [adapter.matrix?.rows, adapter.matrix?.columns, adapter.states?.across].filter(Boolean)) expect(props.get(axis!)?.type, `${adapter.component} ${axis}`).toBe("enum")
      const parts = new Set(((contract.parts ?? []) as Doc[]).map((p) => p.id))
      for (const p of adapter.anatomy?.parts ?? []) expect(parts.has(p), `${adapter.component} ${p}`).toBe(true)
      const states = new Set(((contract.states ?? []) as Doc[]).map((s) => s.id))
      for (const st of Object.keys(adapter.states?.render ?? {})) expect(states.has(st), `${adapter.component} ${st}`).toBe(true)
    }
    expect(sampled).toEqual([...SAMPLE_COMPONENTS])
  })

  it("has example metadata and a demo for every contract example of every documented component, and no others", async () => {
    for (const slug of Object.keys(documented)) {
      const contract = JSON.parse(readFileSync(join(__dirname, `../../../packages/specification/contracts/components/${slug}.json`), "utf8"))
      const ids = [...((contract.examples ?? []) as string[])].sort()
      expect(Object.keys(examples[slug] ?? {}).sort(), slug).toEqual(ids)
      const { demos } = await import(`../src/examples/${slug}/demos.ts`)
      expect(Object.keys(demos).sort(), slug).toEqual(ids)
    }
  })
})
