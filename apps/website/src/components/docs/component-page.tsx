// The reusable component documentation page. Specification sections are generated from the
// dataset; authored guidance and examples are kept visibly separate; live previews come from the
// component's preview adapter, or the page says none is registered.

import type { ComponentType } from "react"

import { Badge } from "@/components/ui/badge"
import { summaries } from "@/content/components/summaries"
import type { Example } from "@/examples"
import type { LoadedDocs } from "@/lib/docs/types"
import { pagePrompt } from "@/lib/docs/components-index"
import { componentIdOf } from "@/lib/docs/format"
import { usageOf } from "@/lib/docs/usage"

import { ApiReferenceSection, hasApiReference } from "./api-reference"
import { CopyableCode } from "./code"
import { CopyPromptButtons } from "./copy-menu"
import { ExamplesSection } from "./examples"
import { InstallationSection } from "./installation"
import { ForLibrary, LibrarySwitch } from "./library"
import { NeighbourArrows, NeighbourNav, neighbours } from "./neighbours"
import { InternalBanner, UnpublishedNotice } from "./notices"
import { OnThisPage } from "./on-this-page"
import type { PreviewAdapter } from "./previews"
import { SPECIFICATION_SECTIONS } from "./sections"
import { DocSection } from "./section"

export const examplesOf = (component: { document: { examples?: unknown } }) => (component.document.examples as string[] | undefined) ?? []

function UsageSection({ slug, exampleId }: { slug: string; exampleId?: string }) {
  const usage = usageOf(slug, exampleId)
  if (!usage) return null
  return (
    <DocSection id="usage" title="Usage">
      <CopyableCode code={usage.imports} language="tsx" />
      {usage.code ? <CopyableCode code={usage.code} language="tsx" /> : null}
    </DocSection>
  )
}

export function ComponentDocPage({ slug, title, docs, Guidance, examples, demos = {}, preview }: { slug: string; title: string; docs: LoadedDocs; Guidance: ComponentType; examples: Record<string, Example>; demos?: Record<string, ComponentType>; preview?: PreviewAdapter }) {
  const component = docs.dataset.components.find((c) => c.id === componentIdOf(slug))
  const previews = preview ? (preview.matrix ? ["variants"] : []) : ["previews"]
  const around = neighbours("Components", `/docs/components/${slug}`)
  const hasUsage = Boolean(usageOf(slug, undefined))
  return (
    <>
      {docs.audience === "internal" ? <InternalBanner /> : null}
      <div className="flex flex-col gap-12 py-12 md:py-16">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Component</Badge>
            {docs.audience === "internal" ? <Badge variant="destructive">Internal · unpublished</Badge> : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-4xl font-normal tracking-tight">{title}</h1>
            <NeighbourArrows {...around} />
          </div>
          {component ? <p className="max-w-232 text-xl text-balance text-muted-foreground">{summaries[slug] ?? component.document.description}</p> : null}
          <CopyPromptButtons prompt={pagePrompt(`/docs/components/${slug}`, title)} />
          {component ? (
            <div className="flex flex-col gap-2 pt-2">
              <LibrarySwitch />
              <ForLibrary library="radix">
                <p className="text-sm text-muted-foreground">The examples are written for Base UI. The Radix UI version has the same parts and looks the same; its props follow Radix UI.</p>
              </ForLibrary>
            </div>
          ) : null}
        </header>
        {!component ? (
          <UnpublishedNotice title={title} />
        ) : (
          <>
            <OnThisPage
              items={[
                ...(examplesOf(component).length ? [["examples", "Examples"]] : []),
                ["installation", "Installation"],
                ...(hasUsage ? [["usage", "Usage"]] : []),
                ["guidance", "Guidance"],
                ["properties", "Properties"],
                ...previews.map((p) => [p, p === "variants" ? "Variants" : "Previews"]),
                ["states", "States"],
                ["anatomy", "Anatomy"],
                ["accessibility", "Accessibility"],
                ["token-bindings", "Tokens"],
                ["mappings", "In Figma and code"],
                ["specification", "Specification"],
                ...(hasApiReference(slug) ? [["api-reference", "API Reference"]] : []),
              ] as [string, string][]}
            />
            <ExamplesSection ids={examplesOf(component)} modules={examples} demos={demos} />
            <InstallationSection slug={slug} />
            <UsageSection slug={slug} exampleId={examplesOf(component)[0]} />
            <DocSection id="guidance" title="Guidance" description="When to use it, and how to use it well.">
              <Guidance />
            </DocSection>
            {SPECIFICATION_SECTIONS.map((S) => (
              <S key={S.name} component={component} dataset={docs.dataset} preview={preview} />
            ))}
            <ApiReferenceSection slug={slug} />
          </>
        )}
        <NeighbourNav label="Components" {...around} />
      </div>
    </>
  )
}
