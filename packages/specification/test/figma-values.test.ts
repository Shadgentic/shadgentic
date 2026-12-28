// How the shared Figma reader and comparator model layouts that differ from code's: an icon code
// positions absolutely over the end padding, and a unitless contract line height against a px one.
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { loadSnapshot } from "../src/bootstrap.ts"
import { figmaComparator } from "../src/parity/figma/compare.ts"
import type { Observation } from "../src/parity/figma/observations.ts"
import { figmaValue } from "../src/parity/figma/values.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const { compare } = figmaComparator(
  {
    configuration: json("contracts/configurations/shadgentic.json"),
    tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
    figmaBinding: json("bindings/figma/shadgentic-library.json"),
    variables: loadSnapshot(root).snapshot,
  },
  {},
)

/** A select frame (10 px inline padding, 6 px gap) holding a 16 px chevron, in one direction. */
const select = (dir: "ltr" | "rtl", iconVariables: Obj = { width: ["Style/select/trigger/icon-size"] }) => {
  const frame = { padding: [10, 10, 4, 4], gap: 6, variables: { paddingLeft: ["Primitives/spacing/2-5"], paddingRight: ["Primitives/spacing/2-5"], itemSpacing: ["Primitives/spacing/1-5"] } }
  const icon = { width: 16, variables: iconVariables }
  return { variant: { root: {} }, layers: new Map<string, Obj>([["part.select", frame], ["part.icon", icon]]), assignment: { contexts: new Map([["sg.config.axis.direction", `sg.config.direction.${dir}`]]), parts: new Map() } } as unknown as Observation
}

describe("Figma end padding holding an in-flow icon", () => {
  it("adds the gap and the icon to the frame's end padding, on the mirrored side in right-to-left variants", () => {
    for (const dir of ["ltr", "rtl"] as const) {
      const fv = figmaValue(select(dir), "part.select", "padding-inline-end", { framePadding: true, inFlowEndIcon: { "part.select": "part.icon" } })
      expect(fv).toEqual({ variables: ["Primitives/spacing/2-5", "Primitives/spacing/1-5", "Style/select/trigger/icon-size"], literal: [10, 6, 16], kind: "dimension", composite: true })
      expect(compare({ token: "sg.token.base.spacing.8" }, fv, "light", "padding-inline-end")).toMatchObject({ value: "match-by-value", dependency: "different-structure" })
    }
  })

  it("leaves the start padding and parts without the option as the frame's own", () => {
    expect(figmaValue(select("ltr"), "part.select", "padding-inline-start", { framePadding: true, inFlowEndIcon: { "part.select": "part.icon" } })).toEqual({ variables: ["Primitives/spacing/2-5"], literal: 10, kind: "dimension" })
    expect(figmaValue(select("ltr"), "part.select", "padding-inline-end", { framePadding: true })).toEqual({ variables: ["Primitives/spacing/2-5"], literal: 10, kind: "dimension" })
  })

  it("sums the literals, unbound, when a piece has no variable", () => {
    const fv = figmaValue(select("ltr", {}), "part.select", "padding-inline-end", { framePadding: true, inFlowEndIcon: { "part.select": "part.icon" } })
    expect(fv).toEqual({ variables: [], literal: [10, 6, 16], kind: "dimension", composite: true })
    expect(compare({ token: "sg.token.base.spacing.8" }, fv, "light", "padding-inline-end")).toMatchObject({ value: "match-by-value", dependency: "unbound-raw" })
  })
})

describe("a unitless contract line height against a px Figma line height", () => {
  const lh = (value: number, fontSize: number) => ({ variables: [], literal: value, kind: "dimension" as const, fontSize })

  it("resolves the ratio at the layer's font size", () => {
    // leading-snug 1.375 at 16 px is 22 px.
    expect(compare({ token: "sg.token.base.leading.snug" }, lh(22, 16), "light", "line-height")).toEqual({ value: "match-by-value", contract: "sg.token.base.leading.snug", figma: "literal" })
    expect(compare({ token: "sg.token.base.leading.snug" }, lh(20, 14), "light", "line-height")).toEqual({
      value: "mismatch",
      contract: "sg.token.base.leading.snug",
      figma: "literal",
      details: { contractValue: { type: "dimension", value: 19.25, unit: "px" }, figmaValue: { type: "dimension", value: 20, unit: "px" }, delta: { deltaPx: 0.75 } },
    })
  })

  it("reads the font size of a px line height from the text layer", () => {
    const o = { variant: { root: {} }, layers: new Map([["part.title", { text: { fontSize: 14, lineHeight: { unit: "PIXELS", value: 20 }, variables: { lineHeight: ["Style/item/line-height"] } } }]]), assignment: { contexts: new Map(), parts: new Map() } } as unknown as Observation
    expect(figmaValue(o, "part.title", "line-height")).toEqual({ variables: ["Style/item/line-height"], literal: 20, kind: "dimension", fontSize: 14 })
  })
})
