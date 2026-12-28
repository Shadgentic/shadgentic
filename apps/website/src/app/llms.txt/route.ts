// /llms.txt (llmstxt.org): every documentation page as a plain-text index for AI agents, built
// from the same navigation the sidebar shows, so it never lists a page that doesn't exist.

import { DOCS_NAV } from "@/lib/docs/nav"

const SITE = "https://shadgentic.com"

export function GET() {
  const sections = DOCS_NAV.map((s) => `## ${s.title}\n\n${s.items.map((i) => `- [${i.title}](${SITE}${i.href})`).join("\n")}`)
  const text = [
    "# Shadgentic",
    "> shadcn/ui as one design system shared by Figma, code and AI agents: components, tokens and values defined once in contracts both sides read. Add components with `npx shadcn@latest add @shadgentic/<name>`; components read their values from tokens, never raw values.",
    ...sections,
  ].join("\n\n")
  return new Response(`${text}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } })
}
