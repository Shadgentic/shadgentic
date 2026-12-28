import { describe, expect, it } from "vitest"
import { extractCvaConfigs } from "../src/extract-api.ts"

describe("extractCvaConfigs", () => {
  it("reads literal cva class strings", () => {
    const src = `const v = cva("base a", { variants: { size: { sm: "h-7", lg: "h-9" } }, defaultVariants: { size: "sm" } })`
    expect(extractCvaConfigs("x.tsx", src)).toEqual([{ name: "v", base: "base a", variants: { size: { sm: "h-7", lg: "h-9" } }, defaultVariants: { size: "sm" } }])
  })

  it("refuses non-literal class strings", () => {
    expect(extractCvaConfigs("x.tsx", `const v = cva(base, {})`)).toBeUndefined()
    expect(extractCvaConfigs("x.tsx", `const v = cva("a", { variants: { size: { sm: cls } } })`)).toBeUndefined()
  })
})
