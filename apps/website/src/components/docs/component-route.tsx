// One documentation route per component (OI-006). Each static route under app/docs/components/
// imports its own preview adapter and example demos, so its client bundle holds only that
// component's executable previews; shared chunks stay shared. The checks are fail-closed and run
// at build (prerender): an undocumented slug, an adapter of another component, a preview the
// registry does not list or a listed preview that is not passed all throw.

import type { Metadata } from "next"
import type { ComponentType } from "react"

import { ComponentDocPage } from "@/components/docs/component-page"
import type { PreviewAdapter } from "@/components/docs/previews"
import { documented } from "@/content/components"
import { examples } from "@/examples"
import { loadDocs } from "@/lib/docs/load"
import { PREVIEW_COMPONENTS } from "@/previews/registry"

/** Validates one route's registration; throws on any inconsistency. */
export function checkRoute(slug: string, preview: PreviewAdapter | undefined): void {
  if (!Object.hasOwn(documented, slug)) throw new Error(`Invalid component route: no documented component "${slug}".`)
  if (preview && preview.component !== slug) throw new Error(`Invalid component route: "${slug}" passes the preview adapter of "${preview.component}".`)
  if (Boolean(preview) !== PREVIEW_COMPONENTS.includes(slug)) throw new Error(`Invalid component route: "${slug}" ${preview ? "passes a preview the registry does not list" : "is listed in the preview registry but passes no adapter"}.`)
}

export function componentRoute(slug: string, preview: PreviewAdapter | undefined, demos: Readonly<Record<string, ComponentType>>) {
  checkRoute(slug, preview)
  const entry = documented[slug]!
  return {
    generateMetadata: async (): Promise<Metadata> => ({ title: `${entry.title} · Shadgentic` }),
    Page: async function ComponentDocs() {
      const docs = await loadDocs()
      return (
        <ComponentDocPage slug={slug} title={entry.title} docs={docs} Guidance={entry.Guidance} examples={examples[slug] ?? {}} demos={demos} preview={preview} />
      )
    },
  }
}
