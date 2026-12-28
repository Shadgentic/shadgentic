// /docs/components/<slug>.md (rewritten here in next.config.ts): a component page as Markdown,
// generated at build. Component pages themselves stay one static route each (OI-006).

import { documented } from "@/content/components"
import { componentMarkdown } from "@/lib/docs/component-markdown"

export const generateStaticParams = () => Object.keys(documented).map((slug) => ({ slug }))

export async function GET(_request: Request, { params }: RouteContext<"/md/components/[slug]">) {
  const { slug } = await params
  const markdown = await componentMarkdown(slug)
  if (!markdown) return new Response("Not found", { status: 404 })
  return new Response(markdown, { headers: { "Content-Type": "text/markdown; charset=utf-8" } })
}
