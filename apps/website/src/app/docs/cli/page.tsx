import type { Metadata } from "next"

import { ArticleSection, DocsArticle } from "@/components/docs/article"
import { CopyableCode } from "@/components/docs/code"

export const metadata: Metadata = { title: "CLI · Shadgentic" }

export default function CliPage() {
  return (
    <DocsArticle
      title="CLI"
      description="shadgentic creates or sets up your app, adds components from the Shadgentic registry (through the shadcn CLI), checks your design system and proposes changes from code."
    >
      <ArticleSection title="init">
        <p>
          In a new or empty folder, it creates a Next.js app (TypeScript, Tailwind CSS, the App Router, <code>src/</code>) with Shadgentic set up,
          installs it, adds the button, card, badge, input, label and separator components, and replaces the home page with a starter page built
          from them. It commits the result as &quot;Set up Shadgentic&quot;.
        </p>
        <p>
          In an existing app, it adds Shadgentic where it is: the specification (<code>design-system/</code>), the stylesheet with every token (
          <code>styles/shadgentic.css</code>), its configuration (<code>shadgentic.config.json</code>) and a CI workflow that runs{" "}
          <code>shadgentic check</code>. It also points the shadcn CLI at Shadgentic&apos;s components in <code>components.json</code> (adding
          the registry to yours, if you have one), adds a <code>cn</code> helper and the packages the stylesheet needs, and imports the stylesheet
          into your global CSS.
        </p>
        <p>
          It never overwrites a file you wrote: it stops if Shadgentic&apos;s own files already exist, and only adds to yours. <code>--style</code>{" "}
          picks the primitives for a new <code>components.json</code>: <code>radix-nova</code> (Radix, the default) or <code>base-nova</code>{" "}
          (Base UI). <code>--no-app</code> sets up the design system alone, without an app. It needs Node.js 20 or later and git.
        </p>
        <CopyableCode code="npx shadgentic@latest init my-app [--style radix-nova|base-nova]" language="bash" />
      </ArticleSection>
      <ArticleSection title="add">
        <p>
          Adds Shadgentic components to your app with the shadcn CLI, so it holds only the components its screens use. Each one brings the
          components and packages it depends on. Names work with or without <code>@shadgentic/</code>. If <code>components.json</code> doesn&apos;t
          point at Shadgentic yet, it adds the registry first.
        </p>
        <CopyableCode code="npx shadgentic add dialog tabs" language="bash" />
      </ArticleSection>
      <ArticleSection title="check">
        <p>Reports, in plain words, whether two things agree:</p>
        <ul>
          <li>the contracts are valid;</li>
          <li>
            the stylesheet declares every token with its value, and every line Tailwind needs to read it, so no class silently falls back to
            Tailwind&apos;s defaults.
          </li>
        </ul>
        <p>
          It exits with an error when they don&apos;t, so CI fails the pull request. When Figma hasn&apos;t caught up with the contracts yet, it
          says so as a warning, not an error: connect Studio and use Bring up to date in the Figma plugin to bring Figma along.
        </p>
        <CopyableCode code="npx shadgentic check [directory]" language="bash" />
        <p>
          Changed a value in <code>styles/shadgentic.css</code> by hand? <code>--fix</code> writes your edits into the contracts first, the
          same edits <code>propose</code> finds, so the design system and the stylesheet agree again and Figma can follow later. It lists what it
          wrote. An edit it can&apos;t take (a value that isn&apos;t on the scale) stays in the stylesheet, listed with the reason; and if the
          result wouldn&apos;t be valid, it writes nothing.
        </p>
        <CopyableCode code="npx shadgentic check --fix" language="bash" />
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
          versions they came from, and your stylesheet with what the contracts say:
        </p>
        <ul>
          <li>
            a token class you replaced with a value class (<code>rounded-card-radius</code> with <code>rounded-lg</code>) becomes a token change:
            Card&apos;s radius follows radius lg, so the change reaches Figma too;
          </li>
          <li>
            a value you changed in <code>styles/shadgentic.css</code> becomes that token&apos;s new value, and <code>var(--other)</code> makes it
            follow another token. Only scale tokens (sizes, spacing, colours) have values of their own: any other is listed as not a scale value;
          </li>
          <li>
            Tailwind&apos;s own scale classes work too: <code>rounded-full</code>, <code>bg-blue-600</code> or <code>text-lg</code> in place of a
            token class follows that step of the design system&apos;s scale;
          </li>
          <li>anything else you changed (new classes, markup, a value in brackets like <code>rounded-[7px]</code>) is listed with the reason, never sent.</li>
        </ul>
        <p>
          Pick the changes to send (or <code>--all</code>), and say why with <code>-m</code>, or when it asks. Send related changes together, one purpose per
          proposal. <code>-t</code> sets the title; <code>--dry-run</code> shows the proposal without sending it. To propose a token value directly,
          use <code>--token</code> with <code>--value</code> or <code>--alias</code>.
        </p>
        <CopyableCode code={`npx shadgentic propose -m "Softer cards for the new brand"`} language="bash" />
        <CopyableCode code={`npx shadgentic propose --token component.card.radius --alias radius.lg -m "Softer cards"`} language="bash" />
        <p>
          Once an approved proposal is merged, its token follows your value, so the value class is no longer needed.{" "}
          <code>--restore</code> puts the token class back (<code>rounded-lg</code> becomes <code>rounded-card-radius</code> again). A change still in
          review, or declined, is listed and left as it is. A stylesheet edit needs nothing: the merged pull request rewrites the stylesheet.
        </p>
        <CopyableCode code="npx shadgentic propose --restore" language="bash" />
      </ArticleSection>
    </DocsArticle>
  )
}
