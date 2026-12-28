// A component page as Markdown (/docs/components/<slug>.md), for "View as Markdown" and AI assistants:
// summary, installation, usage, every example's code and the API reference links.

import { readFileSync } from "node:fs"
import { join } from "node:path"

import { basePrimitives, radixPrimitives } from "@/components/docs/api-reference"
import { addCommand, installCommand, needs } from "@/components/docs/installation"
import { documented } from "@/content/components"
import { summaries } from "@/content/components/summaries"
import { examples } from "@/examples"
import { componentIdOf } from "@/lib/docs/format"
import { loadDocs } from "@/lib/docs/load"
import { NAMESPACE } from "@/lib/registry"

import { SITE } from "./components-index"
import { usageOf } from "./usage"

const code = (source: string, language = "tsx") => "```" + language + "\n" + source.trimEnd() + "\n```"

/** Manual installation of the Base UI version: its packages, then every file to copy. */
function manual(slug: string): string[] {
  const need = needs(slug, "base-nova")
  if (!need) return []
  return [
    "### Manual installation",
    ...(need.packages.length ? ["Install the following dependencies:", code(`${installCommand.npm} ${need.packages.join(" ")}`, "bash")] : []),
    "Copy and paste the following code into your project.",
    ...need.files.flatMap((f) => [`\`${f.path}\``, code(f.code)]),
    "Update the import paths to match your project setup. For the Radix UI version, see the same page with the Radix UI tab.",
  ]
}

export async function componentMarkdown(slug: string): Promise<string | undefined> {
  const entry = documented[slug]
  if (!entry) return undefined
  const component = (await loadDocs()).dataset.components.find((c) => c.id === componentIdOf(slug))
  const ids = (component?.document.examples as string[] | undefined) ?? []
  const usage = usageOf(slug, ids[0])
  const refs = (label: string, list: { name: string; href: string }[]) => (list.length ? `${label}: ${list.map((p) => `[${p.name}](${p.href})`).join(", ")}` : undefined)
  const parts = [
    `# ${entry.title}`,
    summaries[slug] ?? component?.document.description,
    `Page: ${SITE}/docs/components/${slug}`,
    "## Installation",
    code(`${addCommand.npm} ${NAMESPACE}/${slug}`, "bash"),
    "The CLI adds the Base UI or the Radix UI version, following the style in components.json (base-nova or radix-nova).",
    ...manual(slug),
    ...(usage ? ["## Usage", code(usage.imports), ...(usage.code ? [code(usage.code)] : [])] : []),
    ...(ids.length ? ["## Examples"] : []),
    ...ids.flatMap((id) => {
      const e = examples[slug]?.[id]
      return e ? [`### ${e.title}`, e.description, code(readFileSync(join(/* turbopackIgnore: true */ process.cwd(), e.file), "utf8"))] : []
    }),
    ...[refs("Base UI", basePrimitives(slug)), refs("Radix UI", radixPrimitives(slug))].filter(Boolean).length
      ? ["## API Reference", ...[refs("Base UI", basePrimitives(slug)), refs("Radix UI", radixPrimitives(slug))].filter((x): x is string => Boolean(x))]
      : [],
    `Every documentation page, for AI agents: ${SITE}/llms.txt`,
  ]
  return parts.filter((p): p is string => Boolean(p)).join("\n\n") + "\n"
}
