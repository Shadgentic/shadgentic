// The reusable pattern documentation page (Step 6g-0), for patterns and AI Elements. A pattern is a
// composition of documented components: its specification sections (composition, regions, parts,
// contexts) come from the dataset; authored guidance and examples are kept visibly separate. The page
// reads like a component page: copy-prompt buttons, section links, examples first, previous and next.

import Link from "next/link"
import type { ComponentType } from "react"

import { Badge } from "@/components/ui/badge"
import { documented } from "@/content/components"
import { patternSummaries } from "@/content/patterns/summaries"
import type { Example } from "@/examples"
import { pagePrompt } from "@/lib/docs/components-index"
import { shortDigest, slugOf } from "@/lib/docs/format"
import type { LoadedDocs, Obj } from "@/lib/docs/types"

import { CopyPromptButtons } from "./copy-menu"
import { EvidenceLegend } from "./evidence"
import { ExamplesSection } from "./examples"
import { ComposedInstallationSection } from "./installation"
import { NeighbourArrows, NeighbourNav, neighbours } from "./neighbours"
import { InternalBanner, UnpublishedNotice } from "./notices"
import { OnThisPage } from "./on-this-page"
import { Code, DocSection, Table } from "./section"

/** A used contract, linked to its documentation page when it has one. */
function ContractLink({ id }: { id: string }) {
  const slug = slugOf(id)
  return Object.hasOwn(documented, slug) ? (
    <Link href={`/docs/components/${slug}`} className="underline underline-offset-4">
      <Code>{id}</Code>
    </Link>
  ) : (
    <Code>{id}</Code>
  )
}

export function PatternDocPage({ slug, id, title, ai, docs, Guidance, examples, demos }: { slug: string; id: string; title: string; ai: boolean; docs: LoadedDocs; Guidance: ComponentType; examples: Record<string, Example>; demos: Record<string, ComponentType> }) {
  const pattern = docs.dataset.patterns?.find((p) => p.id === id)
  const p = pattern?.document
  const href = `/docs/patterns/${slug}`
  const section = ai ? "AI Elements" : "Patterns"
  const around = neighbours(section, href)
  const uses = ((p?.uses ?? []) as Obj[]).map((u) => slugOf(u.contract as string))
  const hasParts = ((p?.parts ?? []) as Obj[]).length > 0
  return (
    <>
      {docs.audience === "internal" ? <InternalBanner /> : null}
      <div className="flex flex-col gap-12 py-12 md:py-16">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{ai ? "AI Element" : "Pattern"}</Badge>
            {docs.audience === "internal" ? <Badge variant="destructive">Internal · unpublished</Badge> : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-4xl font-normal tracking-tight">{title}</h1>
            <NeighbourArrows {...around} />
          </div>
          {p ? <p className="max-w-232 text-xl text-balance text-muted-foreground">{patternSummaries[slug] ?? p.description}</p> : null}
          <CopyPromptButtons prompt={pagePrompt(href, title)} />
        </header>
        {!pattern || !p ? (
          <UnpublishedNotice title={title} />
        ) : (
          <>
            <OnThisPage
              items={[
                ...(Object.keys(examples).length ? [["examples", "Examples"]] : []),
                ["installation", "Installation"],
                ["guidance", "Guidance"],
                ["composition", "Composition"],
                ["regions", "Regions"],
                ...(hasParts ? [["parts", "Parts"]] : []),
                ["contexts", "Contexts"],
                ["specification", "Specification"],
              ] as [string, string][]}
            />
            <ExamplesSection ids={Object.keys(examples)} modules={examples} demos={demos} description="Authored examples composing the installed components. They never override the specification." />
            <ComposedInstallationSection slugs={uses} />
            <DocSection id="guidance" title="Guidance" description="When to use it, and how to use it well.">
              <Guidance />
            </DocSection>
            <DocSection id="composition" title="Composition" evidence={["generated"]} description="The component contracts the pattern composes. Their behavior and accessibility apply unchanged.">
              <Table head={["Contract", "Version range"]} rows={((p.uses ?? []) as Obj[]).map((u) => [<ContractLink key="c" id={u.contract} />, <Code key="r">{u.range}</Code>])} />
            </DocSection>
            <DocSection id="regions" title="Regions" evidence={["generated"]} description="The places of the composition and the contracts each accepts.">
              <Table
                head={["Region", "Title", "Cardinality", "Accepts"]}
                rows={((p.regions ?? []) as Obj[]).map((r) => [
                  <Code key="i">{r.id}</Code>,
                  r.title ?? "—",
                  r.cardinality,
                  <div key="a" className="flex flex-wrap gap-1">
                    {(r.accepts as string[]).map((a) => (
                      <ContractLink key={a} id={a} />
                    ))}
                  </div>,
                ])}
              />
            </DocSection>
            {hasParts && (
              <DocSection id="parts" title="Parts" evidence={["generated"]} description="Elements the composition owns, with the tokens that style them. A part that depicts a component takes that component's appearance.">
                <Table
                  head={["Part", "Title", "Role", "Cardinality", "Parent", "Tokens"]}
                  rows={((p.parts ?? []) as Obj[]).map((x) => [
                    <Code key="i">{x.id}</Code>,
                    x.title ?? "—",
                    [x.role, x.overflow && x.overflow !== "visible" ? `overflow ${x.overflow}` : null].filter(Boolean).join(", "),
                    x.cardinality,
                    x.parent ? <Code key="p">{x.parent}</Code> : "—",
                    x.depicts ? (
                      <span key="t" className="text-muted-foreground">
                        Depicts <ContractLink id={x.depicts} />
                      </span>
                    ) : (
                      <ul key="t" className="flex flex-col gap-1">
                        {((p.tokenBindings ?? []) as Obj[])
                          .filter((b) => b.part === x.id)
                          .map((b) => (
                            <li key={b.id}>
                              {b.property}: <Code>{b.token ?? b.keyword}</Code>
                            </li>
                          ))}
                      </ul>
                    ),
                  ])}
                />
              </DocSection>
            )}
            <DocSection id="contexts" title="Contexts" evidence={["generated"]} description="Configuration axes the composition responds to.">
              {(p.contexts as string[] | undefined)?.length ? (
                <ul className="flex flex-wrap gap-2">
                  {(p.contexts as string[]).map((c) => (
                    <li key={c}>
                      <Code>{c}</Code>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">None.</p>
              )}
            </DocSection>
            <DocSection id="specification" title="Specification" evidence={["generated"]}>
              {p.description ? <p className="max-w-232 text-sm text-muted-foreground">{p.description}</p> : null}
              <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["Contract", <Code key="c">{pattern.id}</Code>],
                  ["Version and status", `${pattern.version} · ${pattern.status}`],
                  ["License", p.license?.spdx],
                  ["Public digest", <Code key="d">{shortDigest(pattern.publicDigest)}</Code>],
                ].map(([k, v]) => (
                  <div key={String(k)} className="flex flex-col gap-1">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              <EvidenceLegend />
            </DocSection>
          </>
        )}
        <NeighbourNav label={section} {...around} />
      </div>
    </>
  )
}
