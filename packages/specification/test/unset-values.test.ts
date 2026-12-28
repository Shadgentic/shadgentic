// What the code parity counts when the code does not set a property (a part a style doesn't draw),
// and the ring reader with a box shadow that draws no ring.

import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { ResolvedValue } from "@shadgentic/tokens"
import { componentCode } from "../src/code/component-code.ts"
import { isUnsetValue } from "../src/parity/code-parity.ts"

const repo = join(fileURLToPath(new URL("..", import.meta.url)), "../..")
const px = (value: number): ResolvedValue => ({ type: "dimension", dimension: { value, unit: "px" } })
const color = (alpha: number): ResolvedValue => ({ type: "color", color: { space: "srgb", components: [0, 0, 0], alpha } })

describe("values a property has when the code does not set it", () => {
  it("are no spacing, border, ring or radius, a transparent colour, full opacity, normal weight and preflight's line height", () => {
    for (const p of ["padding-inline-start", "padding-block", "gap", "column-gap", "border-width", "border-block-start-width", "ring-width", "radius"]) expect([p, isUnsetValue(p, px(0))]).toEqual([p, true])
    for (const p of ["background-color", "border-color", "ring-color"]) expect([p, isUnsetValue(p, color(0))]).toEqual([p, true])
    expect(isUnsetValue("opacity", { type: "number", number: 100 })).toBe(true)
    expect(isUnsetValue("font-weight", { type: "fontWeight", fontWeight: 400 })).toBe(true)
    expect(isUnsetValue("line-height", { type: "number", number: 1.5 })).toBe(true)
  })

  it("are nothing else: other values, and properties without a defined unset value", () => {
    expect(isUnsetValue("padding-block", px(4))).toBe(false)
    expect(isUnsetValue("height", px(0))).toBe(false)
    expect(isUnsetValue("font-size", px(0))).toBe(false)
    expect(isUnsetValue("background-color", color(0.5))).toBe(false)
    expect(isUnsetValue("foreground-color", color(0))).toBe(false)
    expect(isUnsetValue("opacity", { type: "number", number: 50 })).toBe(false)
    expect(isUnsetValue("font-weight", { type: "fontWeight", fontWeight: 500 })).toBe(false)
    expect(isUnsetValue("line-height", { type: "number", number: 1.25 })).toBe(false)
  })
})

describe("ring reader", () => {
  it("reads no ring from a box shadow alone, and a ring's width and colour from ring utilities", async () => {
    const code = await componentCode(repo, [["shadow-xs"], ["ring-2", "ring-ring"]])
    const shadow = code.properties(["shadow-xs"], { dark: false, dir: "ltr" } as never)
    expect([shadow.get("part.root|ring-width"), shadow.get("part.root|ring-color")]).toEqual([undefined, undefined])
    const ring = code.properties(["ring-2", "ring-ring"], { dark: false, dir: "ltr" } as never)
    expect(ring.get("part.root|ring-width")?.value).toEqual({ kind: "length", px: 2 })
    expect(ring.get("part.root|ring-color")?.refs).toContain("--ring")
  })
})
