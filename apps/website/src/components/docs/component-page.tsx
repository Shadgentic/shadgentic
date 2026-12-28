// The reusable component documentation page. Specification sections are generated from the
// dataset; authored guidance and examples are kept visibly separate; live previews come from the
// component's preview adapter, or the page says none is registered.

import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react"
import Link from "next/link"
import type { ComponentType } from "react"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { summaries } from "@/content/components/summaries"
import type { Example } from "@/examples"
import type { LoadedDocs } from "@/lib/docs/types"
import { PROMPT, SITE } from "@/lib/docs/components-index"
import { componentIdOf } from "@/lib/docs/format"
import { DOCS_NAV } from "@/lib/docs/nav"
import { usageOf } from "@/lib/docs/usage"

import { ApiReferenceSection, hasApiReference } from "./api-reference"
import { CopyableCode } from "./code"
import { CopyPromptButtons } from "./copy-menu"
import { ExamplesSection } from "./examples"
import { InstallationSection } from "./installation"
import { ForLibrary, LibrarySwitch } from "./library"
import { InternalBanner, UnpublishedNotice } from "./notices"
import { OnThisPage } from "./on-this-page"
import type { PreviewAdapter } from "./previews"
import { SPECIFICATION_SECTIONS } from "./sections"
import { DocSection } from "./section"

export const examplesOf = (component: { document: { examples?: unknown } }) => (component.document.examples as string[] | undefined) ?? []

/** The components before and after this one, in the sidebar's order. */
function neighbours(slug: string) {
  const items = DOCS_NAV.find((s) => s.title === "Components")?.items ?? []
  const i = items.findIndex((x) => x.href === `/docs/components/${slug}`)
  return { previous: i > 0 ? items[i - 1] : undefined, next: i >= 0 ? items[i + 1] : undefined }
}

export const pagePrompt = (slug: string, title: string) => `I'm looking at the Shadgentic documentation for ${title}: ${SITE}/docs/components/${slug}.md\nHelp me use it. Be ready to explain it, give examples, or help debug.\n\n${PROMPT}`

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
  const { previous, next } = neighbours(slug)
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
            <div className="flex items-center gap-2">
              {previous ? (
                <Link href={previous.href} aria-label={`Previous: ${previous.title}`} className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }))}>
                  <ArrowLeftIcon />
                </Link>
              ) : null}
              {next ? (
                <Link href={next.href} aria-label={`Next: ${next.title}`} className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }))}>
                  <ArrowRightIcon />
                </Link>
              ) : null}
            </div>
          </div>
          {component ? <p className="max-w-232 text-xl text-balance text-muted-foreground">{summaries[slug] ?? component.document.description}</p> : null}
          <CopyPromptButtons prompt={pagePrompt(slug, title)} />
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
        {previous || next ? (
          <nav aria-label="Components" className="flex items-center justify-between gap-3 border-t pt-6">
            {previous ? (
              <Link href={previous.href} className={cn(buttonVariants({ variant: "outline" }))}>
                <ArrowLeftIcon data-icon="inline-start" />
                {previous.title}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={next.href} className={cn(buttonVariants({ variant: "outline" }))}>
                {next.title}
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </>
  )
}
