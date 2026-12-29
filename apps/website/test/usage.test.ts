import { describe, expect, it } from "vitest"

import { componentMarkdown } from "@/lib/docs/component-markdown"
import { patternMarkdown } from "@/lib/docs/pattern-markdown"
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

  it("serves an AI Element page as Markdown: the components it composes, in one command, and its examples' code", async () => {
    const md = (await patternMarkdown("ai-chat"))!
    expect(md).toMatch(/^# Chat\n/)
    expect(md).toContain("Page: https://shadgentic.com/docs/patterns/ai-chat\n")
    expect(md).toMatch(/npx shadcn@latest add (@shadgentic\/[a-z-]+ ?)+\n/)
    expect(md).toContain("](https://shadgentic.com/docs/components/message.md)")
    expect(md).toContain("```tsx\n")
    expect(await patternMarkdown("not-a-pattern")).toBeUndefined()
  })
})
