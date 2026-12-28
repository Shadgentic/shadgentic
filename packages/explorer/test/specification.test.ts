import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { createExplorer } from "../src/index.ts"
import { specificationInput } from "./support.ts"

const input = specificationInput()

describe("real specification (internal dataset; tests only)", () => {
  const started = performance.now()
  const ex = createExplorer(input)
  const createMs = performance.now() - started

  it("covers every collection and token type", () => {
    // 1740 before Step 6h-3, plus sg.token.font.mono and sg.token.heading.letter-spacing.tight (typography-vocabulary.md §6),
    // plus the eight light/dark semantic colours that follow the code (2026-12-12), plus Input's invalid border
    // and the switch thumb off/on (three semantic and two component tokens, 2026-12-13), plus Bubble's tinted
    // background and its hover per base colour and theme (eight primitive, one semantic and one component token, 2026-12-15),
    // plus the switch thumb's checked offset per size (two component tokens, 2026-12-17),
    // plus the outline button's focused border (one semantic and one component token, 2026-12-17),
    // plus the light/dark field, choice, Code Block destructive border and active tab border colours (nine semantic tokens, 2026-12-17),
    // plus the themes' dark sidebar and the menu accent's accent colours, light and dark (one primitive and four component tokens, 2026-12-20),
    // plus the readable layer: 32 semantic and 907 component tokens in two new sets (2026-12-21),
    // plus the parts Mira draws differently from Nova (98 per-style component tokens, 2026-12-21),
    // plus readable names for the 323 style tokens the style checks added after the readable layer (2026-12-24).
    expect(ex.tokens).toHaveLength(3382)
    expect(ex.tokenSets).toHaveLength(12)
    expect(ex.types).toEqual(["color", "dimension", "fontFamily", "fontWeight", "number"])
  })

  it("resolves the canonical configuration and every single-axis variation without diagnostics", () => {
    const options = ex.axes.filter((a) => a.kind === "token-mode" || a.kind === "color-mode").flatMap((a) => a.values.filter((v) => !v.disabled).map((v) => ({ [a.id]: v.id })))
    for (const o of [{}, ...options]) expect(ex.session(o).status().resolution, JSON.stringify(o)).toMatchObject({ status: "resolved", unresolved: 0 })
  }, 60_000)

  it("resolves deterministic multi-axis combinations", () => {
    const axes = ex.axes.filter((a) => a.kind === "token-mode" || a.kind === "color-mode")
    let seed = 7
    const next = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed)
    for (let i = 0; i < 40; i++) {
      const selection = Object.fromEntries(axes.map((a) => {
        const values = a.values.filter((v) => !v.disabled)
        return [a.id, values[next() % values.length]!.id]
      }))
      expect(ex.session(selection).status().resolution.unresolved).toBe(0)
    }
  }, 60_000)

  it("separates declared implementation support from token-preview capability and never claims verification", () => {
    expect(ex.session().status()).toMatchObject({ implementation: { status: "supported" }, tokenPreview: { status: "canonical" } })
    // Radius large: CSS-mapped tokens depend on it, but the website binding declares it not represented.
    expect(ex.session({ "sg.config.axis.radius": "sg.config.radius.large" }).status()).toMatchObject({
      implementation: { status: "not-supported", axes: [{ evidence: "not-represented", binding: "sg.binding.code.website" }] },
      tokenPreview: { status: "available" },
      staticParity: { status: "none" },
    })
    // Theme blue: previewable, yet no binding declares it, so support is unknown (never inferred).
    expect(ex.session({ "sg.config.axis.theme": "sg.config.theme.blue" }).status()).toMatchObject({ implementation: { status: "not-established" }, tokenPreview: { status: "available" } })
    // Dark color mode: declared by the website binding's modes.
    expect(ex.session({ "sg.config.axis.color-mode": "sg.config.color-mode.dark" }).status().implementation).toMatchObject({ status: "supported", axes: [{ evidence: "declared" }] })
    // Style vega: previewable since components read their style-dependent tokens (Accordion's mapped variables), yet no binding declares it.
    expect(ex.session({ "sg.config.axis.style": "sg.config.style.vega" }).status()).toMatchObject({ implementation: { status: "not-established" }, tokenPreview: { status: "available" } })
  })


  it("previews only mapped CSS variables", () => {
    const { variables, unresolved } = ex.session({ "sg.config.axis.theme": "sg.config.theme.blue" }).previewVariables()
    // Every css-variable mapping of the code binding, and nothing else (components reading their tokens add theirs).
    const code = JSON.parse(readFileSync(fileURLToPath(new URL("../../specification/bindings/code/website.json", import.meta.url)), "utf8")) as { tokens: { transform: { name: string; params: { name: string } } }[] }
    const mappings = code.tokens.filter((m) => m.transform.name === "css-variable").map((m) => m.transform.params.name)
    expect(Object.keys(variables).sort()).toEqual([...new Set(mappings)].sort())
    expect(unresolved).toEqual([])
  })

  it("stays within its performance budget", () => {
    const t = performance.now()
    ex.session({ "sg.config.axis.base-color": "sg.config.base-color.zinc" }).status()
    const sessionMs = performance.now() - t
    // Generous CI budgets; measured locally at roughly 70 ms and 3 ms.
    expect(createMs).toBeLessThan(2_000)
    expect(sessionMs).toBeLessThan(500)
  })
})
