import type { Metadata } from "next"
import { Fragment } from "react"

import { InternalBanner, UnpublishedNotice } from "@/components/docs/notices"
import { TokenExplorer } from "@/components/docs/tokens/token-explorer"
import { TypographyRecipes } from "@/components/docs/tokens/typography-recipes"
import { Badge } from "@/components/ui/badge"
import { explorerInput } from "@/lib/docs/explorer-input"
import { loadDocs } from "@/lib/docs/load"
import { buttonPreview } from "@/previews/button"

export const metadata: Metadata = { title: "Tokens · Shadgentic" }

// The adapters with a token sample (SAMPLE_COMPONENTS in the preview registry), imported statically so
// this route's client bundle holds only them (OI-006).
const SAMPLES = [buttonPreview]

export default async function TokensPage() {
  const docs = await loadDocs()
  const input = explorerInput(docs.dataset)
  return (
    <>
      {docs.audience === "internal" ? <InternalBanner /> : null}
      <div className="flex flex-col gap-10 py-12 md:py-16">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Tokens</Badge>
            {docs.audience === "internal" ? <Badge variant="destructive">Internal · unpublished</Badge> : null}
          </div>
          <h1 className="text-4xl font-normal tracking-tight">Token explorer</h1>
          <p className="max-w-232 text-xl text-balance text-muted-foreground">
            Every canonical token with its definition, resolution path, dependencies and impact, resolved by the shared token engine for any valid
            configuration.
          </p>
        </header>
        {input ? <TokenExplorer input={input} samples={SAMPLES.map((a) => <Fragment key={a.component}>{a.sample?.()}</Fragment>)} /> : <UnpublishedNotice title="Token" />}
        {docs.dataset.typography ? <TypographyRecipes foundation={docs.dataset.typography} /> : null}
      </div>
    </>
  )
}
