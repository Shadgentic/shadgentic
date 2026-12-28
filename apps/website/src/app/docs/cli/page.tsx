import type { Metadata } from "next"
import Link from "next/link"

import { ArticleSection, DocsArticle } from "@/components/docs/article"
import { CopyableCode } from "@/components/docs/code"

export const metadata: Metadata = { title: "CLI · Shadgentic" }

export default function CliPage() {
  return (
    <DocsArticle
      title="CLI"
      description="Two command-line tools: shadgentic sets up and checks your design system, and the shadcn CLI adds components from the Shadgentic registry."
    >
      <ArticleSection title="init">
        <p>
          Adds Shadgentic to a project: a new one, or an existing app. It writes the specification (<code>design-system/</code>), the stylesheet with
          every token and the lines that connect it to Tailwind (<code>styles/shadgentic.css</code>), its configuration (
          <code>shadgentic.config.json</code>) and a CI workflow that runs <code>shadgentic check</code>.
        </p>
        <p>
          It never overwrites a file: it stops if any of those already exists, and it keeps the app&apos;s own <code>package.json</code> and{" "}
          <code>.gitignore</code>. It needs Node.js 20 or later and git.
        </p>
        <CopyableCode code="npx shadgentic init [directory] [--name <package name>]" language="bash" />
      </ArticleSection>
      <ArticleSection title="check">
        <p>Reports, in plain words, whether three things agree:</p>
        <ul>
          <li>the contracts are valid;</li>
          <li>
            the stylesheet declares every token with its value, and every line Tailwind needs to read it, so no class silently falls back to
            Tailwind&apos;s defaults;
          </li>
          <li>the recorded Figma state matches the contracts.</li>
        </ul>
        <p>It exits with an error when they don&apos;t, so CI fails the pull request.</p>
        <CopyableCode code="npx shadgentic check [directory]" language="bash" />
      </ArticleSection>
      <ArticleSection title="adopt">
        <p>
          Moves an existing shadcn/ui project&apos;s components onto Shadgentic&apos;s without losing your changes. For each component it compares
          the shadcn/ui file you started from, your file and Shadgentic&apos;s:
        </p>
        <ul>
          <li>a component you never changed is replaced;</li>
          <li>your changes are kept where Shadgentic didn&apos;t change the same lines;</li>
          <li>
            a value you changed where Shadgentic now reads a token (a button height, a background colour) becomes a token proposal, saved in{" "}
            <code>shadgentic-adopt.json</code> for Studio, so Figma follows too;
          </li>
          <li>anything else is marked like a git conflict, never overwritten.</li>
        </ul>
        <p>
          It adds the components and shared files yours depend on and lists the packages to install. <code>--all</code> also adds every other
          component. Without <code>--write</code> it only reports; with it, it needs a clean git working tree. It reads the project&apos;s style:
          Base UI (<code>base-nova</code>) or Radix (<code>radix-nova</code>), whose components stay on Radix.
        </p>
        <CopyableCode code="npx shadgentic adopt [directory] [--write] [--all]" language="bash" />
      </ArticleSection>
      <ArticleSection title="login">
        <p>
          Signs you in to Studio, so <code>propose</code> can send to Studio as you. Your browser opens Studio: allow the sign-in there if
          the page shows the same code as your terminal. The sign-in is stored in your home folder, readable only by you.
        </p>
        <CopyableCode code="npx shadgentic login" language="bash" />
      </ArticleSection>
      <ArticleSection title="propose">
        <p>
          Proposes a design-system change from code, with a reason, for review in Studio. It compares your components with the Shadgentic
          versions they came from:
        </p>
        <ul>
          <li>
            a token class you replaced with a value class (<code>rounded-card-radius</code> with <code>rounded-lg</code>) becomes a token change:
            Card&apos;s radius follows radius lg, so the change reaches Figma too;
          </li>
          <li>anything else you changed (new classes, markup) is listed as not proposable, never sent.</li>
        </ul>
        <p>
          Pick the changes to send (or <code>--all</code>), and say why with <code>-m</code>. Send related changes together, one purpose per
          proposal. <code>-t</code> sets the title; <code>--dry-run</code> shows the proposal without sending it. To propose a token value directly,
          use <code>--token</code> with <code>--value</code> or <code>--alias</code>.
        </p>
        <CopyableCode code={`npx shadgentic propose -m "Softer cards for the new brand"`} language="bash" />
        <CopyableCode code={`npx shadgentic propose --token component.card.radius --alias radius.lg -m "Softer cards"`} language="bash" />
        <p>
          Once an approved proposal is merged, its token follows your value, so the value class is no longer needed.{" "}
          <code>--restore</code> puts the token class back (<code>rounded-lg</code> becomes <code>rounded-card-radius</code> again). A change still in
          review, or declined, is listed and left as it is.
        </p>
        <CopyableCode code="npx shadgentic propose --restore" language="bash" />
      </ArticleSection>
      <ArticleSection title="add (shadcn CLI)">
        <p>
          Components come from the Shadgentic registry through the shadcn CLI, so each project holds only the components its screens use. Each one
          brings the components and packages it depends on. Set the registry up once in <code>components.json</code> (see{" "}
          <Link href="/docs/installation" className="underline underline-offset-4">
            Installation
          </Link>
          ), then:
        </p>
        <CopyableCode code="npx shadcn@latest add @shadgentic/button @shadgentic/dialog" language="bash" />
      </ArticleSection>
    </DocsArticle>
  )
}
