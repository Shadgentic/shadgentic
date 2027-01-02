import type { Metadata } from "next"
import Link from "next/link"

import { ArticleSection, DocsArticle } from "@/components/docs/article"

export const metadata: Metadata = { title: "Studio · Shadgentic" }

export default function StudioPage() {
  return (
    <DocsArticle
      title="Studio"
      description="Studio is where a team changes its design system: a change proposed from Figma or from code is reviewed once, and both sides follow."
    >
      <p className="rounded-lg border p-4 text-sm text-muted-foreground">
        Studio is in Public Beta and free while we test it. Sign in at{" "}
        <a href="https://studio.shadgentic.com" className="underline underline-offset-4">
          studio.shadgentic.com
        </a>
        .
      </p>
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
            <strong>Approve</strong>: for a change from Figma, Studio opens a pull request in your repository with the contracts, the stylesheet and
            the Figma record updated together. A change from code is already the developer&apos;s own pull request (see below). Merging stays in
            GitHub, under your own rules.
          </li>
          <li>
            <strong>Apply</strong>: the plugin applies the approved values to your Figma file, so both sides end in the same state.
          </li>
        </ul>
        <p>
          A reviewer who rejects a request says why. The person who sent it reads that message on the request&apos;s page, by email, in the
          Figma plugin and in the terminal (<code>npx shadgentic status</code>). In Figma, Check for changes lists the rejected values unticked,
          with the message and a button that puts the approved value back.
        </p>
      </ArticleSection>
      <ArticleSection title="Changes from code">
        <p>
          When a developer runs <code>npx shadgentic propose</code>, the change arrives as their own pull request: their git pushes a branch with
          the change in its final form, and Studio opens the pull request from it. Before anyone reviews it, Studio checks that the branch holds
          exactly the proposed change and nothing else. If it holds anything more, or anything different, Studio says what on the request page and
          in the pull request, and the change can&apos;t be approved.
        </p>
        <p>
          Studio adds a check called <strong>Shadgentic</strong> to the pull request. It waits while the change is in review, turns green when
          it&apos;s approved, and red when it&apos;s rejected or the branch no longer holds the proposed change. Every new push to the branch is
          checked again, and a change pushed after approval needs a new request.
        </p>
        <p>
          The check doesn&apos;t stop anyone from merging by itself. To require a design approval before merging, make <strong>Shadgentic</strong> a
          required status check in your repository&apos;s branch protection for main (in GitHub: Settings, Branches). A pull request merged before
          it&apos;s approved isn&apos;t an approval: Studio marks the request out of date, and Bring up to date in the plugin brings Figma along.
        </p>
      </ArticleSection>
      <ArticleSection title="Staying current">
        <p>
          When shadcn/ui adds or changes a component, Shadgentic updates its contracts and library. Studio will show each update as a change to
          review, and values your team customized are never overwritten without a decision.
        </p>
      </ArticleSection>
      <ArticleSection title="Teams">
        <p>
          In the hosted Studio, Owner, Admin, Reviewer, Contributor and Viewer roles decide who can propose, review and approve, with an audit log
          of approvals and role changes. It connects to your repository through a GitHub App you install, and never holds personal credentials.
        </p>
      </ArticleSection>
      <ArticleSection title="AI assistants">
        <p>
          Claude and other AI assistants can read your design system in Studio through its MCP server: what waits for review, requests and their
          reviews, tokens and components. They read as the person who allowed them and can&apos;t change anything. See{" "}
          <Link href="/docs/llms" className="underline underline-offset-4">
            AI and LLMs
          </Link>{" "}
          to connect one.
        </p>
      </ArticleSection>
    </DocsArticle>
  )
}
