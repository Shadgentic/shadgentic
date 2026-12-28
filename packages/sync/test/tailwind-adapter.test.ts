// The Tailwind adapter against the installed Tailwind: every class of every base scale must read our
// variable, so a Tailwind upgrade that renames its theme variables fails here, line by line, instead
// of silently disconnecting Studio edits.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { compileClasses } from "@shadgentic/specification/tailwind"
import { governedStylesheet, probeClass, readSpecification, SCALES, scaleVariable, tokenSetsOf, verifyCss, verifyTheme, writeGovernedCss } from "../src/index.ts"

const repo = fileURLToPath(new URL("../../..", import.meta.url))
const site = join(repo, "apps/website")
const css = readFileSync(join(site, "src/app/globals.css"), "utf8")
const spec = readSpecification(join(repo, "packages/specification"))
const tokens = tokenSetsOf(spec.documents).flatMap((f) => (JSON.parse(f.content).tokens as { id: string }[]).map((t) => t.id))
const mapped = new Map((spec.codeBinding.tokens as { token: string; transform: { params: { name: string } } }[]).map((m) => [m.token, m.transform.params.name]))

describe("Tailwind adapter", () => {
  for (const scale of SCALES) {
    const scaled = tokens.filter((id) => id.startsWith(`${scale.family}.`))

    it(`maps every ${scale.family} token to our variable, with its canonical value`, () => {
      expect(scaled.length).toBeGreaterThan(0)
      expect(scaled.filter((t) => mapped.get(t) !== scaleVariable(scale, t))).toEqual([])
      expect(verifyCss(css, spec.codeBinding, spec.documents, new Set(scaled))).toEqual([])
    })

    it(`compiles every ${scale.probe.class} class to read our variable`, async () => {
      const classes = scaled.map((t) => probeClass(scale, t))
      const compiled = await compileClasses(site, css, classes)
      const read = (cls: string) => compiled.rules.find((r) => r.selector.replace(/\\/g, "") === `.${cls}`)?.declarations.filter(([p]) => p === scale.probe.property).map(([, v]) => v).at(-1)
      const broken = scaled.filter((t) => !read(probeClass(scale, t))?.includes(`var(${scaleVariable(scale, t)})`)).map((t) => `${probeClass(scale, t)}: ${read(probeClass(scale, t)) ?? "no rule"}`)
      expect(broken).toEqual([])
    }, 60_000)
  }

  // The line height that comes with a text size: px in tokens and Figma, a ratio in code.
  const withPx = (id: string, px: number) =>
    spec.documents.map((d) => {
      if (!d.path.startsWith("contracts/tokens/")) return d
      const doc = JSON.parse(d.content)
      for (const t of doc.tokens) if (t.id === id) t.value = { literal: { dimension: { value: px, unit: "px" } } }
      return { ...d, content: JSON.stringify(doc) }
    })
  const declared = (text: string, name: string) => new RegExp(`\\n\\s*${name}:\\s*([^;]+);`).exec(text)?.[1]

  it("declares each line height as its ratio over the font size of the same step", () => {
    expect(declared(css, "--base-line-height-sm")).toBe("1.4285714")
    expect(declared(css, "--text-sm--line-height")).toBe("var(--base-line-height-sm)")
  })

  it("rewrites the ratio when either the line height or the font size changes, and verifies it", () => {
    const sm = new Set(["sg.token.base.line-height.sm", "sg.token.base.font-size.sm"])
    for (const [id, px, ratio] of [["sg.token.base.line-height.sm", 21, "1.5"], ["sg.token.base.font-size.sm", 16, "1.25"]] as const) {
      const after = withPx(id, px)
      const out = writeGovernedCss(css, spec.codeBinding, spec.documents, after)
      expect(out.surfaced).toEqual([])
      expect(declared(out.css, "--base-line-height-sm")).toBe(ratio)
      expect(verifyCss(out.css, spec.codeBinding, after, sm)).toEqual([])
      expect(verifyCss(css, spec.codeBinding, after, sm)).not.toEqual([])
    }
  })

  it("exposes every governed variable the contracts need in the website's @theme inline", () => {
    expect(verifyTheme(css, spec.codeBinding, spec.documents)).toEqual([])
    expect(verifyTheme(css.replace(/\n\s*--color-primary: [^;]+;/, ""), spec.codeBinding, spec.documents)).toEqual([expect.stringContaining("--color-primary: missing")])
  })

  // The stylesheet `shadgentic init` writes, imported after tailwindcss as a company app does.
  it("generates a stylesheet whose Tailwind classes read the tokens: scales, semantic colors and component utilities", async () => {
    const sheet = governedStylesheet(spec.codeBinding, spec.documents)
    expect(sheet.skipped).toEqual([])
    expect(verifyTheme(sheet.css, spec.codeBinding, spec.documents)).toEqual([])
    const compiled = await compileClasses(site, `@import "tailwindcss";\n${sheet.css}`, ["p-4", "leading-snug", "opacity-50", "bg-primary", "gap-button-gap-sm"])
    const read = (cls: string, property: string) => compiled.rules.find((r) => r.selector === `.${cls}`)?.declarations.find(([p]) => p === property)?.[1]
    expect(read("p-4", "padding")).toContain("var(--base-spacing-4)")
    expect(read("leading-snug", "line-height")).toContain("var(--base-leading-snug)")
    expect(read("opacity-50", "opacity")).toContain("var(--base-opacity-50)")
    expect(read("bg-primary", "background-color")).toContain("var(--primary)")
    expect(read("gap-button-gap-sm", "gap")).toContain("var(--button-gap-sm)")
  }, 60_000)
})
