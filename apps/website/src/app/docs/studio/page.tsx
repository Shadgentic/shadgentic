import type { Metadata } from "next"

import { ArticleSection, DocsArticle } from "@/components/docs/article"

export const metadata: Metadata = { title: "Studio · Shadgentic" }

export default function StudioPage() {
  return (
    <DocsArticle
      title="Studio"
      description="Studio is where a team changes its design system: a change proposed from Figma or from code is reviewed once, and both sides follow."
    >
      <p className="rounded-lg border p-4 text-sm text-muted-foreground">Studio is in private beta. A free hosted beta at your-company.shadgentic.com is coming.</p>
      <ArticleSection title="Before you start">
        <ul>
          <li>
            <strong>A GitHub repository</strong> for your app: one you already have, or a new one. To start from nothing, create the app with{" "}
            <code>npx shadgentic@latest init my-app</code> and push it to a new repository. An empty repository needs a first commit, so create it
            with a README. Studio sets up a repository that doesn&apos;t have Shadgentic yet through a pull request you merge.
          </li>
          <li>
            <strong>A copy of the Shadgentic library in Figma</strong>, from the Figma Community, renamed for your design system.
          </li>
          <li>
            <strong>The Shadgentic plugin</strong> in Figma, to connect that file to Studio.
          </li>
        </ul>
      </ArticleSection>
      <ArticleSection title="How a change travels">
        <ul>
          <li>
            <strong>Propose</strong>: a designer changes a variable in Figma and the plugin sends it, or a developer proposes a new value from code.
          </li>
          <li>
            <strong>Review</strong>: Studio shows what changes and everything that depends on it, in light and dark, before anyone approves.
          </li>
          <li>
            <strong>Approve</strong>: Studio opens a pull request in your repository with the contracts, the stylesheet and the Figma record updated
            together. Merging stays in GitHub, under your own rules.
          </li>
          <li>
            <strong>Apply</strong>: the plugin applies the approved values to your Figma file, so both sides end in the same state.
          </li>
        </ul>
      </ArticleSection>
      <ArticleSection title="Staying current">
        <p>
          When shadcn/ui adds or changes a component, Shadgentic updates its contracts and library. Studio will show each update as a change to
          review, and values your team customized are never overwritten without a decision.
        </p>
      </ArticleSection>
      <ArticleSection title="Teams">
        <p>
          In the hosted Studio, Owner, Admin, Reviewer, Contributor and Viewer roles will decide who can propose, review and approve, with an audit
          log of approvals and role changes. It will connect to your repository through a GitHub App you install, and never hold personal
          credentials.
        </p>
      </ArticleSection>
    </DocsArticle>
  )
}
