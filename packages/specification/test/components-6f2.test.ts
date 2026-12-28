import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { CODE_BLOCK_FIXED_PARTS, CODE_BLOCK_SOURCES, codeBlockCodeReport, codeBlockFigmaReport, codeBlockTree, HIGHLIGHTER_SOURCE, loadCodeBlockCode, type CodeBlockShape } from "../src/components/code-block.ts"
import { BUTTON_SOURCE } from "../src/components/input-group.ts"
import { loadCodeInputs, loadComponentInputs } from "../src/components/shared.ts"
import { asInstalled, asInstalledImport, installedSha } from "./support/lock.ts"

type Obj = Record<string, any>
const root = fileURLToPath(new URL("..", import.meta.url))
const repo = join(root, "../..")
const site = join(repo, "apps/website")
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
const file = (p: string) => readFileSync(join(site, "src", p), "utf8")
const lock = (path: string) => (json("upstream.lock.json").upstreams[0].files as Obj[]).find((x) => x.local.path === path)!
const counts = (r: { issues: { part: string; property: string; value: string; assignments: number }[] }) =>
  Object.fromEntries([...new Set(r.issues.filter((i) => i.value !== "match-by-value").map((i) => `${i.part} ${i.property} ${i.value}`))].sort().map((k) => [k, r.issues.filter((i) => `${i.part} ${i.property} ${i.value}` === k).reduce((n, i) => n + i.assignments, 0)]))
const LIGHT = { dark: false, dir: "ltr" } as CodeState
const px = (m: Map<string, any>, k: string) => (m.get(k)?.value?.kind === "length" ? m.get(k).value.px : undefined)
const value = (m: Map<string, any>, k: string) => JSON.stringify(m.get(k)?.value ?? null)
const others = (m: Map<string, unknown>, ...except: string[]) => JSON.stringify([...m].filter(([k]) => !except.some((e) => k.startsWith(`${e}|`))))
const BASE: CodeBlockShape = { variant: "default", size: "default", lineVariant: "default", header: true, actions: true, footer: false, focus: false, copied: false, numbered: false }

describe("upstream and implementation relationships", () => {
  it("locks code-block.tsx and use-highlighted-code's hook and highlighter as reproduced, installed identically (through the CLI's import and icon transforms) and untouched; no package changed", () => {
    for (const p of ["components/ui/code-block.tsx", "hooks/use-highlighted-code.ts", "lib/highlighter.tsx"]) {
      const l = lock(`apps/website/src/${p}`)
      expect([l.reproduction.status, l.install.status, asInstalled(l), l.api.unresolved, l.reproduction.outputSha256 === l.registry.contentSha256]).toEqual(["verified", "identical", "untouched", 0, true])
    }
    const imports = (p: string) => [...file(p).matchAll(/from "([^"]+)"/g)].map((m) => asInstalledImport(m[1]))
    expect(imports("components/ui/code-block.tsx")).toEqual(["react", "class-variance-authority", "cn", "@/components/ui/button", "lucide-react"])
    expect(imports("hooks/use-highlighted-code.ts")).toEqual(["react", "@/lib/highlighter"])
    expect(imports("lib/highlighter.tsx")).toEqual(["react", "shiki/core", "shiki/engine/javascript"])
    // The installed shiki is the reviewed 4.6.0; the highlighter renders tokens as React text, never as HTML.
    expect(JSON.parse(readFileSync(join(site, "node_modules/shiki/package.json"), "utf8")).version).toBe("4.6.0")
    for (const p of ["components/ui/code-block.tsx", "hooks/use-highlighted-code.ts", "lib/highlighter.tsx"]) expect(file(p)).not.toMatch(/dangerouslySetInnerHTML|innerHTML|eval\(|new Function/)
  })

  it("composes Button (the copy button) and reads the highlighter's token class; nothing of AI Elements' Code Block", () => {
    expect(file("components/ui/code-block.tsx")).toMatch(/<Button\s+data-slot="code-block-copy-button"/)
    expect(file("components/ui/code-block.tsx")).not.toMatch(/ai-elements/)
    expect(CODE_BLOCK_SOURCES).toEqual([BUTTON_SOURCE, HIGHLIGHTER_SOURCE])
  })
})

describe("code parity", () => {
  it("compares every variant, size and line variant over the header, actions and footer, focused, copied and numbered; every value matches", async () => {
    const r = codeBlockCodeReport(loadCodeInputs(root, "code-block"), await loadCodeBlockCode(repo))
    expect([r.coverage.assignments, r.coverage.comparisons]).toEqual([4096, 98304])
    expect(counts(r)).toEqual({})
    expect((r.representative as Obj).values.map((v: Obj) => v.status)).toEqual(Array(8).fill("same"))
  })

  it("leaves exactly the runtime and @supports forms unsupported (Step 7); the floating reveal is read (relations, Step 6f-5a)", async () => {
    const code = await loadCodeBlockCode(repo)
    const kinds = code.unsupportedSelectors.map((s) => (s.includes(":hover") || s.includes(":focus-within") ? "reveal" : s.startsWith("@media") ? "pointer media" : s.startsWith("@supports") ? "@supports" : s.startsWith("&:where([dir") ? "rtl wrapper" : s))
    expect(kinds.sort()).toEqual(["@supports", "@supports", "@supports", "@supports", "@supports", "pointer media", "rtl wrapper"])
  })

  it("reads the floating actions through their parent, the line numbers through the numbered content, and the block padding below the content in CSS order", async () => {
    const code = await loadCodeBlockCode(repo)
    const m = (s: Partial<CodeBlockShape>, state = LIGHT) => code.elements(codeBlockTree(code, { ...BASE, ...s }), state)
    // Floating (no header): transparent at rest, the copy button on the background with a ring.
    expect([m({ header: false }).get("part.actions|opacity")?.value, m({}).get("part.actions|opacity")?.value]).toEqual([{ kind: "percent", p: 0 }, undefined])
    // Focus within the block (the focused content) reveals the floating actions (group-focus-within/code-block:, Step 6f-5a).
    expect(m({ header: false, focus: true }).get("part.actions|opacity")?.value).toEqual({ kind: "percent", p: 100 })
    expect(value(m({ header: false }), "part.copy-button|background-color")).not.toBe(value(m({}), "part.copy-button|background-color"))
    // Numbered: the line's grid gap and its ::before number exist only inside a numbered content.
    expect([px(m({ numbered: true }), "part.line|gap"), px(m({}), "part.line|gap")]).toEqual([12, undefined])
    expect(value(m({ numbered: true }), "part.line-number|foreground-color")).toBe(value(m({}), "part.header|foreground-color"))
    // The small size's py-2.5 comes after the footer's pb-2 at equal specificity and wins.
    expect([px(m({ footer: true }), "part.content|padding-block-end"), px(m({ footer: true, size: "sm" }), "part.content|padding-block-end"), px(m({ size: "sm" }), "part.content|padding-block-start")]).toEqual([8, 10, 6])
  })

  it("holds the title, icon and copy button present: removing one changes no compared value of another part (exhaustive independence test)", async () => {
    const code = await loadCodeBlockCode(repo)
    expect(CODE_BLOCK_FIXED_PARTS.map((p) => p.id)).toEqual(["part.title", "part.icon", "part.copy-button"])
    const key = { "part.title": "title", "part.icon": "icon", "part.copy-button": "copyButton" } as const
    let checked = 0
    for (const variant of ["default", "destructive"])
      for (const size of ["default", "sm"])
        for (const lineVariant of ["default", "highlighted", "added", "removed"])
          for (let mask = 0; mask < 64; mask++)
            for (const dark of [false, true])
              for (const dir of ["ltr", "rtl"]) {
                const shape: CodeBlockShape = { variant, size, lineVariant, header: !!(mask & 1), actions: !!(mask & 2), footer: !!(mask & 4), focus: !!(mask & 8), copied: !!(mask & 16), numbered: !!(mask & 32) }
                const s = { dark, dir } as CodeState
                const full = code.elements(codeBlockTree(code, shape), s)
                for (const [part, k] of Object.entries(key)) {
                  // The icon sits in the title: removing the title removes it too.
                  const removed = part === "part.title" ? [part, "part.icon"] : [part]
                  expect(others(code.elements(codeBlockTree(code, { ...shape, [k]: false }), s), ...removed), `${part} ${JSON.stringify(shape)}`).toBe(others(full, ...removed))
                  checked++
                }
              }
    expect(checked).toBe(4096 * 3)
  }, 120_000)
})

describe("Figma", () => {
  const entries = () => (json("bindings/figma/shadgentic-library.json").components as Obj[]).filter((c) => c.use.contract === "sg.component.code-block")

  it("binds all eight Code Block sets, every variant option decoded to a canonical prop, state, context or part presence; no deviation", () => {
    expect(entries().map((c) => c.set.name)).toEqual(["CodeBlock", "CodeBlockHeader", "CodeBlockTitle", "CodeBlockActions", "CodeBlockCopyButton", "CodeBlockContent", "CodeBlockLine", "CodeBlockFooter"])
    expect(entries().filter((c) => c.platformOnly || c.deviations)).toEqual([])
  })

  it("reports capture completeness, decoding and comparison coverage separately, and no value difference (DSC-146 to DSC-149 resolved): the dark and destructive colors are sRGB-clip approximations and the actions' opacity is not represented", () => {
    const r = codeBlockFigmaReport(loadComponentInputs(root, "code-block")) as Obj
    // Capture: every set's variants are the complete cartesian product of its options.
    expect((r.observationScope.sets as Obj[]).map((x) => [x.name, x.completeness.variants, x.completeness.cartesian, x.completeness.unresolvedVariables])).toEqual([["CodeBlock", 32, true, 0], ["CodeBlockHeader", 4, true, 0], ["CodeBlockTitle", 4, true, 0], ["CodeBlockActions", 2, true, 0], ["CodeBlockCopyButton", 4, true, 0], ["CodeBlockContent", 8, true, 0], ["CodeBlockLine", 16, true, 0], ["CodeBlockFooter", 4, true, 0]])
    // Decoding: every observed variant decodes to a canonical assignment.
    expect([r.observationScope.coverage.observations, r.observationScope.coverage.complete]).toEqual([196, true])
    // Comparison: the compared (part, property) pairs, unverified ones included.
    expect([r.observationScope.coverage.comparisons, r.observationScope.coverage.unverifiedComparisons]).toEqual([1834, 32])
    expect(counts(r as Parameters<typeof counts>[0])).toEqual({
      "part.actions opacity not-represented": 34,
      "part.footer foreground-color unsupported": 56,
      "part.header foreground-color unsupported": 32,
      "part.header foreground-color unverified": 16,
      "part.line background-color approximation": 8,
      "part.line-marker foreground-color approximation": 8,
      "part.root border-color approximation": 48,
      "part.root font-size unsupported": 96,
      "part.root foreground-color unsupported": 96,
      "part.title foreground-color unverified": 16,
    })
  })
})
