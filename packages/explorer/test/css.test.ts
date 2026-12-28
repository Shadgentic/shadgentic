// CSS serialization of font-family stacks and letter-spacing values (docs/specs/typography-vocabulary.md §7).

import { describe, expect, it } from "vitest"
import { cssFontFamily, cssLetterSpacing, cssValue } from "../src/css.ts"

describe("font-family serialization", () => {
  it("quotes every family name, leaves generic families unquoted and keeps the stack's order", () => {
    expect(cssFontFamily(["Geist Mono", "ui-monospace", "monospace"])).toBe('"Geist Mono", ui-monospace, monospace')
    expect(cssFontFamily(["Inter"])).toBe('"Inter"')
    expect(cssFontFamily(["sans-serif", "Inter"])).toBe('sans-serif, "Inter"')
    expect(cssValue({ type: "fontFamily", fontFamily: ["Geist", "system-ui"] })).toBe('"Geist", system-ui')
  })

  it("treats only the exact lowercase generic keywords as generic: a capitalized one is a family name", () => {
    expect(cssFontFamily(["Serif", "serif"])).toBe('"Serif", serif')
  })

  it("escapes quotes and backslashes in family names, and rejects control characters", () => {
    expect(cssFontFamily(['My "Quoted" Font', "Back\\slash"])).toBe('"My \\"Quoted\\" Font", "Back\\\\slash"')
    expect(() => cssFontFamily(["Bad\nName"])).toThrow(/control character/)
  })
})

describe("letter-spacing serialization", () => {
  it("writes signed values in shortest form with their unit, zero as 0, and keywords as is", () => {
    expect(cssLetterSpacing({ value: -0.025, unit: "em" })).toBe("-0.025em")
    expect(cssLetterSpacing({ value: -0.4000000059604645, unit: "px" })).toBe("-0.4px")
    expect(cssLetterSpacing({ value: 0.8, unit: "px" })).toBe("0.8px")
    expect(cssLetterSpacing({ value: 0, unit: "em" })).toBe("0")
    expect(cssLetterSpacing({ value: -0, unit: "px" })).toBe("0")
    expect(cssLetterSpacing("normal")).toBe("normal")
    expect(cssLetterSpacing("inherit")).toBe("inherit")
  })
})
