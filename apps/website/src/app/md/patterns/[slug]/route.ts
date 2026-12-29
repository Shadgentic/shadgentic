// /docs/patterns/<slug>.md (rewritten here in next.config.ts): a pattern or AI Element page as
// Markdown, generated at build. Pattern pages themselves stay one static route each (OI-006).

import { documentedPatterns } from "@/content/patterns"
import { patternMarkdown } from "@/lib/docs/pattern-markdown"

export const generateStaticParams = () => Object.keys(documentedPatterns).map((slug) => ({ slug }))

export async function GET(_request: Request, { params }: RouteContext<"/md/patterns/[slug]">) {
  const { slug } = await params
  const markdown = await patternMarkdown(slug)
  if (!markdown) return new Response("Not found", { status: 404 })
  return new Response(markdown, { headers: { "Content-Type": "text/markdown; charset=utf-8" } })
}
