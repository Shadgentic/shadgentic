// A pattern or AI Element page as Markdown (/docs/patterns/<slug>.md), for "View as Markdown" and AI
// assistants: summary, installation of the components it composes, the composition and every
// example's code.

import { readFileSync } from "node:fs"
import { join } from "node:path"

import { addCommand, composedItems } from "@/components/docs/installation"
import { documented } from "@/content/components"
import { documentedPatterns } from "@/content/patterns"
import { patternSummaries } from "@/content/patterns/summaries"
import { patternExamples } from "@/examples/patterns"
import { patternIdOf, slugOf } from "@/lib/docs/format"
import { loadDocs } from "@/lib/docs/load"
import type { Obj } from "@/lib/docs/types"
import { NAMESPACE } from "@/lib/registry"

import { SITE } from "./components-index"

const code = (source: string, language = "tsx") => "```" + language + "\n" + source.trimEnd() + "\n```"

export async function patternMarkdown(slug: string): Promise<string | undefined> {
  const entry = documentedPatterns[slug]
  if (!entry) return undefined
  const pattern = (await loadDocs()).dataset.patterns?.find((p) => p.id === patternIdOf(entry.path))
  const uses = ((pattern?.document.uses ?? []) as Obj[]).map((u) => slugOf(u.contract as string))
  const items = composedItems(uses)
  const examples = Object.values(patternExamples[slug] ?? {})
  const parts = [
    `# ${entry.title}`,
    patternSummaries[slug] ?? (pattern?.document.description as string | undefined),
    `Page: ${SITE}/docs/patterns/${slug}`,
    ...(items.length
      ? ["## Installation", "Add the components it composes, then copy an example below and adapt it. The CLI adds the Base UI or the Radix UI version, following the style in components.json (base-nova or radix-nova).", code(`${addCommand.npm} ${items.map((s) => `${NAMESPACE}/${s}`).join(" ")}`, "bash")]
      : []),
    ...(uses.length ? ["## Composition", uses.map((s) => (Object.hasOwn(documented, s) ? `- [${documented[s]!.title}](${SITE}/docs/components/${s}.md)` : `- ${s}`)).join("\n")] : []),
    ...(examples.length ? ["## Examples"] : []),
    ...examples.flatMap((e) => [`### ${e.title}`, e.description, code(readFileSync(join(/* turbopackIgnore: true */ process.cwd(), e.file), "utf8"))]),
    `Every documentation page, for AI agents: ${SITE}/llms.txt`,
  ]
  return parts.filter((p): p is string => Boolean(p)).join("\n\n") + "\n"
}
