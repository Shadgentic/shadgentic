import { describe, expect, it } from "vitest"

import { componentMarkdown } from "@/lib/docs/component-markdown"
import { jsxOf, partsOf, usageOf } from "@/lib/docs/usage"

describe("component usage", () => {
  it("imports the component's parts, not its helpers or types", () => {
    expect(partsOf("export { Button, buttonVariants, type ButtonProps }\n")).toEqual(["Button"])
  })

  it("takes the JSX an example returns, in either form", () => {
    expect(jsxOf("function A() {\n  return (\n    <A>\n      <B />\n    </A>\n  )\n}\n")).toBe("<A>\n  <B />\n</A>")
    expect(jsxOf("function A() {\n  return <Button>Go</Button>\n}\n")).toBe("<Button>Go</Button>")
  })

  it("reads a documented component and its first example", () => {
    const usage = usageOf("accordion", "example.basic")!
    expect(usage.imports).toBe('import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion"')
    expect(usage.code).toMatch(/^<Accordion/)
  })

  it("serves a component page as Markdown", async () => {
    const md = (await componentMarkdown("accordion"))!
    expect(md).toMatch(/^# Accordion\n/)
    expect(md).toContain("npx shadcn@latest add @shadgentic/accordion")
    expect(md).toContain("https://base-ui.com/react/components/accordion")
    expect(await componentMarkdown("not-a-component")).toBeUndefined()
  })
})
