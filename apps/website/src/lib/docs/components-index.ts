// The components index, shared by its page (/docs/components) and its Markdown (/docs/components.md),
// with the prompt that explains Shadgentic to an AI assistant.

import { DOCS_NAV } from "./nav"

export const SITE = "https://shadgentic.com"
export const COMPONENTS_DESCRIPTION = "Every shadcn/ui component and AI Element, the same in Figma and in code: named like the code, nested like the JSX, bound to the same tokens."

export const PROMPT = `I'm building with Shadgentic (https://shadgentic.com): shadcn/ui as one design system shared by Figma, code and AI agents. Every component, token and value is defined once, in contracts both the Figma library and the code read.

How it works:
- Components are shadcn/ui components on Base UI or Radix UI, added one at a time from the Shadgentic registry: npx shadcn@latest add @shadgentic/<name>. components.json maps "@shadgentic" to https://shadgentic.com/r/{style}/{name}.json, and its style (base-nova or radix-nova) picks the primitives.
- Components read their values from tokens, never raw values. Tokens come in three layers and are generated into one stylesheet Tailwind reads.
- The Figma library has every component, named and nested like the code, bound to the same tokens as Figma variables.
- Changes to tokens are reviewed in Shadgentic Studio and land in the repository as pull requests.

Every documentation page, for AI agents: https://shadgentic.com/llms.txt
Components: https://shadgentic.com/docs/components`

/** The components index's prompt: its Markdown, then how Shadgentic works. */
export const INDEX_PROMPT = `I'm looking at the Shadgentic components: ${SITE}/docs/components.md\nHelp me choose and use them. Be ready to explain them, give examples, or help debug.\n\n${PROMPT}`

const section = (title: string) => DOCS_NAV.find((s) => s.title === title)?.items ?? []
export const componentsIndex = () => ({ components: section("Components"), aiElements: section("AI Elements") })

export function componentsMarkdown(): string {
  const { components, aiElements } = componentsIndex()
  const list = (items: { title: string; href: string }[]) => items.map((i) => `- [${i.title}](${SITE}${i.href})`).join("\n")
  return ["# Components", COMPONENTS_DESCRIPTION, "## Components", list(components), "## AI Elements", list(aiElements), "## About Shadgentic", PROMPT].join("\n\n") + "\n"
}
