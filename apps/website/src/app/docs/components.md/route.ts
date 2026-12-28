// /docs/components.md: the components index as Markdown, for "View as Markdown" and AI assistants.

import { componentsMarkdown } from "@/lib/docs/components-index"

export function GET() {
  return new Response(componentsMarkdown(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } })
}
