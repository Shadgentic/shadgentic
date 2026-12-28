import { describe, expect, it } from "vitest"
import { createCascade, selectorAlternatives, type CodeState } from "../src/code/cascade.ts"
import { parseCompiled } from "../src/code/tailwind.ts"
import { evaluate } from "../src/code/values.ts"

// Synthetic CSS and variables: not Shadgentic data.
const env = (vars: Record<string, string>) => ({ vars: new Map(Object.entries(vars)), isDesignVar: (n: string) => n.startsWith("--x"), rootFontSizePx: 16 })

describe("CSS value evaluation", () => {
  it("evaluates calc, var fallbacks, min and units", () => {
    const e = env({ "--spacing": "0.25rem", "--xr": "10px" })
    expect(evaluate("calc(var(--spacing) * 8)", e)).toMatchObject({ value: { kind: "length", px: 32 }, refs: [], ops: ["calc"] })
    expect(evaluate("min(var(--xr), 8px)", e)).toMatchObject({ value: { kind: "length", px: 8 }, refs: ["--xr"], ops: ["min"] })
    expect(evaluate("var(--missing, 2px)", e).value).toEqual({ kind: "length", px: 2 })
    expect(evaluate("50%", e).value).toEqual({ kind: "percent", p: 50 })
  })

  it("mixes colors with transparent as alpha scaling", () => {
    const r = evaluate("color-mix(in oklab, var(--xc) 20%, transparent)", env({ "--xc": "oklch(0.5 0.1 20)" }))
    expect(r.refs).toEqual(["--xc"])
    expect(r.value).toMatchObject({ kind: "color", color: { space: "oklab", alpha: 0.2 } })
  })

  it("reads a variable as the mix amount (Tailwind's opacity scale: bg-muted/50)", () => {
    const r = evaluate("color-mix(in oklab, var(--xc) var(--xo-50), transparent)", env({ "--xc": "oklch(0.5 0.1 20)", "--xo-50": "50%" }))
    expect(r.refs).toEqual(["--xc", "--xo-50"])
    expect(r.value).toMatchObject({ kind: "color", color: { space: "oklab", alpha: 0.5 } })
    expect(evaluate("color-mix(in oklab, var(--xc) var(--n), transparent)", env({ "--xc": "oklch(0.5 0.1 20)", "--n": "2px" })).error).toContain("bad color-mix operand")
  })

  it("reports what it cannot evaluate", () => {
    expect(evaluate("var(--undefined)", env({})).error).toContain("not defined")
    expect(evaluate("clamp(1px, 2px, 3px)", env({})).error).toContain("unsupported")
    expect(evaluate("calc(1px * 2px)", env({})).error).toBeDefined()
  })
})

describe("cascade", () => {
  const css = parseCompiled(`@layer utilities {
  .bg-a { background-color: red; }
  .dark\\:bg-b:is(.dark *) { background-color: blue; }
  .aria-expanded\\:bg-c[aria-expanded="true"] { background-color: green; }
  @media (hover: hover) { .hover\\:bg-d:hover { background-color: black; } }
  .weird\\:x:nth-child(2) { color: red; }
}`)
  const base: CodeState = { dark: false, dir: "ltr", hover: false, focusVisible: false, pressed: false, disabled: false, invalid: false, expanded: false, hasPopup: false, iconStart: false, iconEnd: false, buttonGroup: false }
  const cascade = createCascade(css)
  const bg = (s: Partial<CodeState>) => cascade.compute(["bg-a", "dark:bg-b", "aria-expanded:bg-c", "hover:bg-d"], { ...base, ...s }).declarations.root.get("background-color")

  it("applies specificity, then source order", () => {
    expect(bg({})).toBe("red")
    expect(bg({ expanded: true })).toBe("green")
    expect(bg({ dark: true })).toBe("blue")
    // Equal specificity (class + one condition): the later rule wins.
    expect(bg({ dark: true, expanded: true })).toBe("green")
    expect(bg({ expanded: true, hover: true })).toBe("black")
  })

  it("never guesses unknown selectors", () => {
    expect(cascade.unsupported).toEqual([".weird\\:x:nth-child(2)"])
  })
})

describe("selector lists (DSC-143)", () => {
  const state = { dark: false, dir: "ltr" } as CodeState
  it("split at top-level commas only: not inside a function's parentheses nor at an escaped character of a class name; quoted attribute values are kept whole", () => {
    expect(selectorAlternatives(".a, .b")).toEqual([".a", ".b"])
    expect(selectorAlternatives(".transition-\\[color\\,box-shadow\\]")).toEqual([".transition-\\[color\\,box-shadow\\]"])
    expect(selectorAlternatives(".has-\\[\\>a\\,\\>button\\]\\:hover\\:x:has( > a,  > button):hover, .y")).toEqual([".has-\\[\\>a\\,\\>button\\]\\:hover\\:x:has( > a,  > button):hover", ".y"])
    expect(selectorAlternatives(".x:is(.a, :not(.b, .c)), .y")).toEqual([".x:is(.a, :not(.b, .c))", ".y"])
    expect(selectorAlternatives(".rounded-\\[min\\(var\\(--r\\)\\,10px\\)\\], .z")).toEqual([".rounded-\\[min\\(var\\(--r\\)\\,10px\\)\\]", ".z"])
    expect(selectorAlternatives('.x[data-a="b"], .y[data-c="d\\"e"]')).toEqual(['.x[data-a="b"]', '.y[data-c="d\\"e"]'])
  })

  it("evaluates a rule whose class name holds an escaped comma, and every alternative of a genuine list", () => {
    const cascade = createCascade(parseCompiled(`@layer utilities {
  .x-\\[a\\,b\\] { color: red; }
  .p, .q { background-color: blue; }
}`))
    expect(cascade.unsupported).toEqual([])
    expect(cascade.compute(["x-[a,b]"], state).declarations.root.get("color")).toBe("red")
    // The fragments of the old split are not classes of the rule.
    expect(cascade.compute(["x-[a"], state).declarations.root.get("color")).toBeUndefined()
    expect(["p", "q"].map((c) => cascade.compute([c], state).declarations.root.get("background-color"))).toEqual(["blue", "blue"])
  })
})
