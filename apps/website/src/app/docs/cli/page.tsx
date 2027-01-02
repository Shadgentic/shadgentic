import type { Metadata } from "next"
import Link from "next/link"

import { ArticleSection, DocsArticle } from "@/components/docs/article"
import { CopyableCode } from "@/components/docs/code"
import { Badge } from "@/components/ui/badge"
import { CLI_NPM_URL, latestCliVersion } from "@/lib/cli-version"

export const metadata: Metadata = { title: "CLI · Shadgentic" }

export default async function CliPage() {
  const version = await latestCliVersion()
  return (
    <DocsArticle
      title="CLI"
      description="shadgentic creates or sets up your app, adds components from the Shadgentic registry (through the shadcn CLI), checks your design system and proposes changes from code."
      actions={
        version && (
          <Badge variant="outline" render={<a href={CLI_NPM_URL} />}>
            Latest version {version}
          </Badge>
        )
      }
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
        <p>
          <code>adopt</code> is for components that started as shadcn/ui&apos;s own files. A component you added from Shadgentic and then edited
          is already Shadgentic&apos;s: <code>propose</code> finds your edits and sends the token changes among them for review.
        </p>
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
          Pick the changes to send: press Enter for all of them, or type their numbers (in a script, <code>--all</code> or{" "}
          <code>--only 1,3</code>). Say why with <code>-m</code>, or when it asks. Send related changes together, one purpose per proposal.{" "}
          <code>-t</code> sets the title. <code>--dry-run</code> says what it would propose and which files the pull request would change, and
          changes nothing. To propose a token value directly, use <code>--token</code> with <code>--value</code> or <code>--alias</code>.
        </p>
        <CopyableCode code={`npx shadgentic propose -m "Softer cards for the new brand"`} language="bash" />
        <CopyableCode code={`npx shadgentic propose --token component.card.radius --alias radius.lg -m "Softer cards"`} language="bash" />
        <p>
          To add a token, use <code>--new-token</code> with its value. A new token is a new step of a scale that has Tailwind classes, named like
          the steps it already has: a spacing step, a font size, a line height or a palette colour. Once it&apos;s approved and merged, it gets its
          CSS variable and class (a line height comes with its text size: <code>text-5xl</code>), and the Figma plugin creates its variable in your
          main library. A designer can add one from Figma too: a new variable named like its scale&apos;s other steps
          (<code>line-height/5xl</code> beside <code>line-height/4xl</code>) is sent as a new token.
        </p>
        <CopyableCode code={`npx shadgentic propose --new-token base.line-height.5xl --value 2.75rem -m "Tighter display text"`} language="bash" />
        <p>Your change becomes your own pull request:</p>
        <ol>
          <li>
            <code>propose</code> writes the change in its final form: your component goes back to its token class, and the token now follows your
            value in the contracts and the stylesheet. Your app looks the same.
          </li>
          <li>
            It commits only those files on a new branch (<code>shadgentic/card-radius</code>) and pushes it with your own git. Studio opens the pull
            request from that branch, so the CLI needs no GitHub access of its own.
          </li>
          <li>Press Enter to open the pull request. The terminal waits for the design approval in Studio and for the merge, and says when each happens.</li>
          <li>Once it&apos;s merged, you&apos;re back on main with your change pulled, along with anything else merged meanwhile. The branch is deleted.</li>
        </ol>
        <CopyableCode
          code={`$ npx shadgentic propose
1. card: component.card.radius follows base.radius.full (rounded-card-radius → rounded-full)
Why? Pill shaped cards
Pushed shadgentic/card-radius and opened pull request #3.
Press Enter to open the pull request…
Waiting for design approval and merge… (Ctrl+C to stop waiting)
✓ Approved in Studio by Mat
✓ Merged
Back on main, pulled 3 commits: your Card radius change and 2 others.`}
          language="bash"
        />
        <p>
          Nothing of yours is lost. Your other uncommitted changes stay as they are. <code>propose</code> doesn&apos;t start when the pull request
          would carry something else: commits you haven&apos;t pushed, new commits on main you haven&apos;t pulled, uncommitted edits in{" "}
          <code>design-system/</code>, or stylesheet edits you aren&apos;t proposing. It says which, and what to do. If git can&apos;t switch back or
          pull cleanly, it stops and says what to do.
        </p>
        <p>
          Your commit hooks run as usual. If one refuses the commit, or changes the files Shadgentic wrote (a formatter), nothing is pushed and
          you&apos;re back where you started. Studio checks those files byte for byte, so leave <code>design-system/</code> and{" "}
          <code>styles/shadgentic.css</code> out of your formatter (for Prettier, list them in <code>.prettierignore</code>).
        </p>
        <p>
          Stopped waiting (Ctrl+C, a closed terminal, or a script with no terminal)? <code>--finish</code> waits again and finishes. Any later{" "}
          <code>propose</code> or <code>check</code> also finishes a merged one by itself. If it&apos;s rejected, the terminal shows the reviewer&apos;s
          message, offers to delete the branch, and puts you back where you started with your edit as it was.
        </p>
        <CopyableCode code="npx shadgentic propose --finish" language="bash" />
        <p>
          A proposal sent with an earlier version of the CLI left your value class in place. Once it&apos;s merged, <code>--restore</code> puts the
          token class back (<code>rounded-lg</code> becomes <code>rounded-card-radius</code> again).
        </p>
        <CopyableCode code="npx shadgentic propose --restore" language="bash" />
      </ArticleSection>
      <ArticleSection title="plugin">
        <p>
          Gets the Figma plugin from Studio into a folder, until the plugin is on Figma Community. The first time, import it in the Figma desktop
          app: Plugins, then Development, then <strong>Import plugin from manifest…</strong>, and pick <code>manifest.json</code> in that folder.
          Run it again to update: Figma uses the new version the next time you open the plugin. Without a folder it uses{" "}
          <code>~/Shadgentic/Figma plugin</code>. Designers can download the same plugin from Studio (Settings, Figma plugin).
        </p>
        <CopyableCode code="npx shadgentic plugin [folder]" language="bash" />
      </ArticleSection>
      <ArticleSection title="skills">
        <p>
          Writes Shadgentic&apos;s skills for AI agents into your project, so an agent working in it follows the design system: it builds from
          the components, takes every value from a token, and prepares design changes for review instead of editing them in. Claude Code reads{" "}
          <code>.claude/skills</code>, the default. Other agents read their own folder: <code>.agents/skills</code> for Codex,{" "}
          <code>.github/skills</code> for GitHub Copilot. Run it again after updating the CLI: it replaces Shadgentic&apos;s skill files and
          leaves your own skills alone. More in{" "}
          <Link href="/docs/llms" className="underline underline-offset-4">
            AI and LLMs
          </Link>
          .
        </p>
        <CopyableCode code="npx shadgentic skills [folder]" language="bash" />
      </ArticleSection>
      <ArticleSection title="status">
        <p>
          Your latest requests in Studio and where each one is: waiting for review, approved, merged, rejected or out of date. A rejected request
          shows the reviewer&apos;s message. <code>--all</code> shows everyone&apos;s requests. When a request of yours is rejected,{" "}
          <code>propose</code> and <code>check</code> also say so once.
        </p>
        <CopyableCode code="npx shadgentic status" language="bash" />
        <CopyableCode
          code={`$ npx shadgentic status
Your requests in Acme Design System

✗ Rejected by Mat · Dec 30, 2026
  Tighter display text (line height 5xl) · from code
  “We checked the draft: there isn't enough reason to change that token.”
  https://acme.shadgentic.com/proposals/3f2a91…

✓ Merged · approved by Mat on Dec 30, 2026
  Softer cards (card radius) · from Figma
  https://acme.shadgentic.com/proposals/8c41d0…`}
          language="bash"
        />
      </ArticleSection>
      <ArticleSection title="Updating">
        <p>
          {version ? (
            <>
              The latest version is <strong>{version}</strong>.{" "}
            </>
          ) : null}
          <code>npx shadgentic@latest</code> always runs the latest version. A repository set up with <code>init</code> installs the CLI as a
          development dependency and runs a fixed version in its CI workflow: update both, with the command below and the version in{" "}
          <code>.github/workflows/shadgentic.yml</code>. Run <code>npx shadgentic skills</code> again afterwards to update the skills.
        </p>
        <CopyableCode code="npm install --save-dev shadgentic@latest" language="bash" />
      </ArticleSection>
    </DocsArticle>
  )
}
