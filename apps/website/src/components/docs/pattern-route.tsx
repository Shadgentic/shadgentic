// One documentation route per pattern (Step 6g-0), as for components (OI-006): each static route
// under app/docs/patterns/ imports its own example demos. An undocumented slug, or demos that do
// not match the pattern's examples, throw at build.

import type { Metadata } from "next"
import type { ComponentType } from "react"

import { PatternDocPage } from "@/components/docs/pattern-page"
import { documentedPatterns } from "@/content/patterns"
import { patternExamples } from "@/examples/patterns"
import { patternIdOf } from "@/lib/docs/format"
import { loadDocs } from "@/lib/docs/load"

/** Validates one route's registration; throws on any inconsistency. */
export function checkPatternRoute(slug: string, demos: Readonly<Record<string, ComponentType>>): void {
  if (!Object.hasOwn(documentedPatterns, slug)) throw new Error(`Invalid pattern route: no documented pattern "${slug}".`)
  const ids = Object.keys(patternExamples[slug] ?? {}).sort().join(", ")
  if (Object.keys(demos).sort().join(", ") !== ids) throw new Error(`Invalid pattern route: "${slug}" demos do not match its examples (${ids}).`)
}

export function patternRoute(slug: string, demos: Readonly<Record<string, ComponentType>>) {
  checkPatternRoute(slug, demos)
  const entry = documentedPatterns[slug]!
  return {
    generateMetadata: async (): Promise<Metadata> => ({ title: `${entry.title} · Shadgentic` }),
    Page: async function PatternDocs() {
      const docs = await loadDocs()
      return (
        <PatternDocPage slug={slug} id={patternIdOf(entry.path)} title={entry.title} ai={entry.path[0] === "ai"} docs={docs} Guidance={entry.Guidance} examples={patternExamples[slug] ?? {}} demos={demos} />
      )
    },
  }
}
