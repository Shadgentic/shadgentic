// The Typography recipes section (Step 6h-3) renders only generated recipe data: token names,
// resolved values and the stated limits, never a value of its own.

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { TypographyRecipes } from "@/components/docs/tokens/typography-recipes"
import type { TypographyFoundation } from "@/lib/docs/types"

const foundation: TypographyFoundation = {
  notes: ["A recipe never implies a heading level: semantic HTML levels are the consumer's."],
  recipes: [
    {
      style: "Heading/h1",
      group: "Heading",
      limitations: [],
      values: [
        { property: "font-family", status: "bound", token: "sg.token.heading.font.heading", value: { type: "fontFamily", fontFamily: ["Geist"] }, figma: "Inter" },
        { property: "font-size", status: "bound", token: "sg.token.base.font-size.4xl", value: { type: "dimension", unit: "px", value: 36 }, figma: "36px" },
        { property: "line-height", status: "bound", token: "sg.token.base.line-height.4xl", value: { type: "dimension", unit: "px", value: 40 }, figma: "40px" },
        { property: "font-weight", status: "bound", token: "sg.token.heading.font.weight.display", value: { type: "fontWeight", fontWeight: 800 }, figma: "Extra Bold" },
        { property: "letter-spacing", status: "matched", token: "sg.token.heading.letter-spacing.tight", value: { type: "dimension", unit: "em", value: -0.025 }, figma: "-2.5%" },
      ],
    },
    {
      style: "Typography/small",
      group: "Typography",
      limitations: ["Line height 100% is unbound."],
      values: [{ property: "line-height", status: "unrepresented", figma: "100%" }],
    },
  ],
}

describe("Typography recipes section", () => {
  const html = renderToStaticMarkup(<TypographyRecipes foundation={foundation} />)

  it("renders token names with their CSS-serialized resolved values", () => {
    expect(html).toContain("heading.letter-spacing.tight")
    expect(html).toContain("-0.025em")
    expect(html).toContain('&quot;Geist&quot;')
    expect(html).toContain(">800<")
  })

  it("states unbound matches, values with no token, and the limits", () => {
    expect(html).toContain("unbound in Figma, matched")
    expect(html).toContain("no token")
    expect(html).toContain("Line height 100% is unbound.")
    expect(html).toContain("never implies a heading level")
  })
})
