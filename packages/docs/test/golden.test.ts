import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { root } from "./support.ts"

// The golden values are checked against fresh generation by `pnpm golden:check` (a sequential CI
// step on the uncached path). This test guards the records' structure.
const golden = (name: string) => JSON.parse(readFileSync(join(root, "golden", name), "utf8"))
const SHA = /^sha256:[0-9a-f]{64}$/

describe("golden regression records", () => {
  it("scope Button digests to its contract, binding entries, parity reports and projections, with their formats", () => {
    const b = golden("button.json")
    expect(b.component).toBe("sg.component.button")
    expect(b.formats).toEqual({
      contractSchema: "0.1.0",
      figmaBindingSchema: "0.1.3",
      codeBindingSchema: "0.1.3",
      reports: { "sg.binding.code.website": 1, "sg.binding.figma.shadgentic-library": 2 },
      dataset: "3",
    })
    for (const v of [b.contract, b.bindings.code, b.bindings.figma, ...Object.values(b.parityReports), ...Object.values(b.projections)]) expect(v).toMatch(SHA)
    expect(Object.keys(b.parityReports).sort()).toEqual(["sg.binding.code.website", "sg.binding.figma.shadgentic-library"])
    expect(Object.keys(b.projections).sort()).toEqual(["contractArtifact", "datasetComponent", "mappingIndexEntries", "paritySummaries", "publicDataset"])
  })

  it("hold one component-scoped record per onboarded component, with its platforms' reports", () => {
    for (const n of ["button", "separator", "label", "badge", "kbd", "skeleton", "spinner", "alert", "card", "avatar", "aspect-ratio", "empty", "item", "input", "textarea", "checkbox", "switch", "radio-group", "slider", "progress", "toggle", "toggle-group", "field", "input-group", "button-group", "native-select", "input-otp", "collapsible", "accordion", "tabs", "breadcrumb", "pagination", "table", "scroll-area", "calendar", "resizable", "carousel", "tooltip", "popover", "hover-card", "dialog", "alert-dialog", "sheet", "drawer", "dropdown-menu", "context-menu", "menubar", "select", "combobox", "command", "navigation-menu", "toast", "sonner", "message", "bubble", "marker", "attachment", "trace", "code-block", "questionnaire", "message-scroller", "chart", "sidebar", "direction"]) {
      const r = golden(`${n}.json`)
      expect(r.component).toBe(`sg.component.${n}`)
      // Sonner has no Figma representation (DSC-001): code evidence only. Direction is a provider with
      // no visual properties and no Figma representation (DSC-180): no parity report at all.
      expect(Object.keys(r.parityReports).sort()).toEqual(n === "direction" ? [] : n === "sonner" ? ["sg.binding.code.website"] : ["sg.binding.code.website", "sg.binding.figma.shadgentic-library"])
      for (const v of [r.contract, r.bindings.code, r.bindings.figma, ...Object.values(r.parityReports), ...Object.values(r.projections)]) expect(v).toMatch(SHA)
    }
  })

  it("keep the Step 6a records as unchecked history", () => {
    const h = golden("history/6a/button.json")
    expect(h.bindings.figma).toBe("sha256:7dd551bb4d9b1fd8e4289c717bac6c7926d9260e1eec2a2a4a5c0da4fdbee522")
    const o = golden("history/6a/6a-outputs.json")
    expect(o.phase).toBe("6a")
    const files = Object.keys(o.files)
    expect(files).toContain("public/dataset.json")
    expect(files).toContain("internal/artifacts/v1/manifest.json")
    for (const v of Object.values(o.files)) expect(v).toMatch(SHA)
  })
})
