// Patterns (Step 6g-0): the code side of a pattern is a composition of documented components, with
// no component of its own. Checked here: each pattern route's registration, and that its examples
// compose only the modules the code binding maps to the contracts the pattern uses.

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { checkPatternRoute } from "@/components/docs/pattern-route"
import { documentedPatterns } from "@/content/patterns"
import { patternSummaries } from "@/content/patterns/summaries"
import { patternExamples } from "@/examples/patterns"
import { demos as sourcesDemos } from "@/examples/patterns/ai-sources/demos"
import SourcesBasic from "@/examples/patterns/ai-sources/basic"
import { patternIdOf } from "@/lib/docs/format"
import type { Obj } from "@/lib/docs/types"

const website = join(__dirname, "..")
const spec = join(website, "../../packages/specification")
const json = (p: string) => JSON.parse(readFileSync(join(spec, p), "utf8")) as Obj
const codeBinding = json("bindings/code/website.json").components as Obj[]

describe("pattern routes", () => {
  it("have one static route per documented pattern, each for a pattern contract", () => {
    const routes = readdirSync(join(website, "src/app/docs/patterns"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
    expect(routes.sort()).toEqual(Object.keys(documentedPatterns).sort())
    for (const [slug, e] of Object.entries(documentedPatterns)) expect(patternIdOf(e.path), slug).toBe(json(`contracts/patterns/${e.path.join("/")}.json`).id)
  })

  it("each have a plain summary for the top of the page", () => {
    expect(Object.keys(patternSummaries).sort()).toEqual(Object.keys(documentedPatterns).sort())
  })

  it("fail closed on an undocumented slug or demos that do not match the examples", () => {
    expect(() => checkPatternRoute("ai-sources", sourcesDemos)).not.toThrow()
    expect(() => checkPatternRoute("nope", sourcesDemos)).toThrow(/no documented pattern "nope"/)
    expect(() => checkPatternRoute("ai-sources", {})).toThrow(/demos do not match its examples/)
  })
})

describe("TanStack Table route isolation (Step 6h-2, OI-006)", () => {
  const src = join(website, "src")
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [join(dir, d.name)] : []))

  it("imports @tanstack/react-table only from the Data Table examples, which only its route's demos module loads", () => {
    const importers = files(src).filter((f) => /from "@tanstack\//.test(readFileSync(f, "utf8"))).map((f) => f.slice(src.length + 1)).sort()
    expect(importers).toEqual(["examples/patterns/data-table/basic.tsx", "examples/patterns/data-table/tasks.tsx"])
    const loaders = files(src).filter((f) => /from "@\/examples\/patterns\/data-table\//.test(readFileSync(f, "utf8"))).map((f) => f.slice(src.length + 1))
    expect(loaders).toEqual(["app/docs/patterns/data-table/page.tsx"])
    const dir = join(src, "examples/patterns/data-table")
    expect(files(dir).filter((f) => /from "\.\/(basic|tasks)"/.test(readFileSync(f, "utf8"))).map((f) => f.slice(dir.length + 1))).toEqual(["demos.ts"])
  })
})

describe("Sources composition in code", () => {
  it("imports UI only from the code binding's modules for the contracts the pattern uses", () => {
    const pattern = json("contracts/patterns/ai/sources.json")
    const allowed = new Set(codeBinding.filter((c) => (pattern.uses as Obj[]).some((u) => u.contract === c.use.contract)).map((c) => c.module as string))
    for (const e of Object.values(patternExamples["ai-sources"]!)) {
      const imports = [...readFileSync(join(website, e.file), "utf8").matchAll(/from "([^"]+)"/g)].map((m) => m[1]!)
      expect(imports.filter((m) => m.startsWith("@/")).every((m) => allowed.has(m))).toBe(true)
      expect(imports.filter((m) => !m.startsWith("@/"))).toEqual(["lucide-react"])
    }
    expect([...allowed]).toEqual(["@/components/ui/trace"])
  })

  it("renders the trigger region and, open, the sources region: one new-tab link per source", () => {
    const html = renderToStaticMarkup(<SourcesBasic />)
    const slots = [...html.matchAll(/data-slot="([a-z-]+)"/g)].map((m) => m[1])
    expect(slots.slice(0, 2)).toEqual(["trace-collapsible", "trace-collapsible-trigger"])
    expect(slots).toContain("trace-collapsible-content")
    expect(slots.filter((s) => s === "trace")).toHaveLength(1)
    const links = [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0])
    expect(links).toHaveLength(3)
    for (const a of links) expect(a).toMatch(/target="_blank" rel="noreferrer"/)
    expect(html).toContain("Used 3 sources")
  })
})

describe.each(Object.entries(documentedPatterns))("%s composition in code (Step 6g-1)", (slug, entry) => {
  const pattern = json(`contracts/patterns/${entry.path.join("/")}.json`)
  const uses = (pattern.uses as Obj[]).map((u) => u.contract as string)
  const patternPackages = (json("inventory/classification.json").dependencies as Obj[]).filter((d) => (d.components as string[]).includes(pattern.id as string)).map((d) => d.package as string)

  it("imports UI only from the code binding's modules for the contracts it uses, and every used contract's module", () => {
    const allowed = new Set(codeBinding.filter((c) => uses.includes(c.use.contract)).map((c) => c.module as string))
    expect(allowed.size).toBe(uses.length)
    const imported = new Set<string>()
    for (const e of Object.values(patternExamples[slug]!)) {
      const imports = [...readFileSync(join(website, e.file), "utf8").matchAll(/from "([^"]+)"/g)].map((m) => m[1]!)
      for (const m of imports.filter((x) => x.startsWith("@/"))) {
        expect(allowed.has(m), `${e.file} imports ${m}`).toBe(true)
        imported.add(m)
      }
      // Outside @/: React, the icons, and only the packages the inventory records for this pattern (@tanstack/react-table for Data Table).
      expect(imports.filter((m) => !m.startsWith("@/") && m !== "react" && m !== "lucide-react").every((m) => patternPackages.includes(m)), e.file).toBe(true)
    }
    expect([...imported].sort()).toEqual([...allowed].sort())
  })

  it("renders its examples from deterministic local fixtures, as text: no raw HTML injection", async () => {
    const demos = (await import(`@/examples/patterns/${slug}/demos`)).demos as Record<string, React.ComponentType>
    // Each used contract's module renders in some example: its data-slot names start with the module's
    // name. An element rendered through another's render prop takes that one's data-slot (a Button as a
    // TooltipTrigger) and keeps its group class (group/button).
    const rendered = new Set<string>()
    for (const [id, Demo] of Object.entries(demos)) {
      expect(Object.keys(patternExamples[slug]!)).toContain(id)
      for (const m of renderToStaticMarkup(<Demo />).matchAll(/data-slot="([a-z-]+)"|group\/([a-z-]+)/g)) rendered.add((m[1] ?? m[2])!)
    }
    for (const c of codeBinding.filter((x) => uses.includes(x.use.contract))) {
      const name = (c.module as string).split("/").pop()!
      expect([...rendered].some((s) => s === name || s.startsWith(`${name}-`)), `${slug} renders ${name}`).toBe(true)
    }
    for (const e of Object.values(patternExamples[slug]!)) expect(readFileSync(join(website, e.file), "utf8")).not.toMatch(/dangerouslySetInnerHTML|fetch\(|useChat|ai\/react/)
  })
})

