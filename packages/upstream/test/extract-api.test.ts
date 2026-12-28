import { describe, expect, it } from "vitest"
import { apiDigest, extractApi } from "../src/extract-api.ts"

const SOURCE = `
import { cva } from "class-variance-authority"
const buttonVariants = cva("base classes", {
  variants: { variant: { default: "a", outline: "b" }, size: { sm: "c", "icon-sm": "d" } },
  defaultVariants: { variant: "default", size: "sm" },
  compoundVariants: [{ variant: "outline", size: "sm", class: "e" }],
})
function Button({ variant = "default", offset = -3, ...props }: Props) { return null }
const Card = ({ size = "md" }: CardProps) => null
export { Button, buttonVariants }
export function Helper() {}
`

describe("extractApi", () => {
  const api = extractApi("x.tsx", SOURCE)

  it("reads exports, cva axes, values, defaults and compound variants", () => {
    expect(api.exports).toEqual(["Button", "Helper", "buttonVariants"])
    expect(api.stylingApis).toEqual([
      {
        name: "buttonVariants",
        baseClassSha256: expect.stringMatching(/^[0-9a-f]{64}$/),
        variants: { variant: ["default", "outline"], size: ["sm", "icon-sm"] },
        defaultVariants: { variant: "default", size: "sm" },
        compoundVariants: 1,
      },
    ])
  })

  it("reads literal prop defaults, including negative numbers", () => {
    expect(api.components.find((c) => c.name === "Button")).toEqual({ name: "Button", propsType: "Props", defaults: { variant: "default", offset: -3 } })
    expect(api.components.find((c) => c.name === "Card")!.defaults).toEqual({ size: "md" })
    expect(api.unresolved).toEqual([])
  })

  it("reports non-static values as unresolved instead of guessing", () => {
    const dynamic = extractApi(
      "y.tsx",
      `const v = cva(BASE, { variants: { [key]: { a: "x" }, size: { [s]: "y" } }, defaultVariants: { size: SIZE } })
       function A({ x = compute() }: P) {}`,
    )
    expect(dynamic.unresolved.map((u) => u.reason)).toEqual([
      "cva base classes of v are not a string literal",
      "variant axis of v cannot be read statically",
      'value of axis "size" in v cannot be read statically',
      "default of v cannot be read statically",
      "default of a A prop is not a literal",
    ])
  })

  it("has a digest independent of source positions but sensitive to API changes", () => {
    const moved = extractApi("x.tsx", `\n\n${SOURCE}`)
    expect(apiDigest(moved)).toBe(apiDigest(api))
    const changed = extractApi("x.tsx", SOURCE.replace('size: "sm" }', 'size: "icon-sm" }'))
    expect(apiDigest(changed)).not.toBe(apiDigest(api))
  })
})
