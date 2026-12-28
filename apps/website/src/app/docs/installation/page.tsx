// Getting started: a new app from one command (`shadgentic init my-app`: Next.js, the design system,
// starter components and page), or Shadgentic added to an existing app (`shadgentic init .`); then
// components one by one with `shadgentic add`.

import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"

import { CopyableCode } from "@/components/docs/code"
import { Badge } from "@/components/ui/badge"

export const metadata: Metadata = { title: "Getting started · Shadgentic" }

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-normal tracking-tight">
        {n}. {title}
      </h2>
      {children}
    </section>
  )
}

export default function InstallationPage() {
  return (
    <div className="flex max-w-232 flex-col gap-10 py-12 md:py-16">
        <header className="flex flex-col gap-3">
          <Badge variant="secondary" className="self-start">
            Docs
          </Badge>
          <h1 className="text-4xl font-normal tracking-tight">Getting started</h1>
          <p className="text-xl text-balance text-muted-foreground">
            Your Figma file has every component. Your code only needs the ones your screens use: set the project up once, then add components as you
            need them.
          </p>
        </header>
        <Step n={1} title="Create your app">
          <p>
            One command creates a Next.js app with Shadgentic set up. It installs everything, adds the first components (button, card, badge,
            input, label and separator) and replaces Next.js&apos;s home page with a starter page built from them. Adding Shadgentic to an app you
            already have? See{" "}
            <a href="#existing-project" className="underline underline-offset-4">
              Existing project
            </a>
            .
          </p>
          <CopyableCode code={"npx shadgentic@latest init my-app\ncd my-app\nnpm run dev"} language="bash" />
          <p>
            Its components use Radix. For Base UI, add <code>--style base-nova</code>. Shadgentic serves its components for both.
          </p>
        </Step>
        <Step n={2} title="Add components">
          <p>
            Add each component your screens use. Its dependencies come with it. Each component page lists its command; the{" "}
            <Link href="/docs/components" className="underline underline-offset-4">
              components
            </Link>{" "}
            page lists them all.
          </p>
          <CopyableCode code="npx shadgentic add dialog tabs" language="bash" />
        </Step>
        <Step n={3} title="Connect it in Studio">
          <p>
            Push the app to a new GitHub repository, then connect it in{" "}
            <Link href="/docs/studio" className="underline underline-offset-4">
              Studio
            </Link>
            . From then on, a change made in Figma or in code is reviewed in Studio and reaches both.
          </p>
        </Step>
        <Step n={4} title="Check">
          <p>Verifies that the contracts, the stylesheet and the recorded Figma state agree. CI runs it on every pull request.</p>
          <CopyableCode code="npx shadgentic check" language="bash" />
        </Step>
        <section id="existing-project" className="flex scroll-mt-28 flex-col gap-6 border-t pt-10">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-normal tracking-tight">Existing project</h2>
            <p className="text-muted-foreground">
              An app with Tailwind CSS v4, with or without shadcn/ui. If it uses shadcn/ui, Shadgentic serves its components on Base UI (
              <code>base-nova</code>) or Radix (<code>radix-nova</code>), and your customized components keep their changes.
            </p>
          </div>
          <Step n={1} title="Add the design system">
            <p>
              Run in the app&apos;s folder, then install. It adds the specification, the stylesheet with every token and a CI check. It points the
              shadcn CLI at Shadgentic in <code>components.json</code> (adding the registry to yours, if you have one), adds the packages the
              stylesheet needs to <code>package.json</code>, and imports the stylesheet into your global CSS. It only adds to your files.
            </p>
            <CopyableCode code={"npx shadgentic@latest init .\nnpm install"} language="bash" />
          </Step>
          <Step n={2} title="Tidy your global CSS">
            <p>
              If your app came from <code>shadcn init</code>, delete what it wrote in your global CSS file and Shadgentic now provides: the{" "}
              <code>:root</code> and <code>.dark</code> blocks of colour and radius values, and the <code>--color-*</code> and{" "}
              <code>--radius-*</code> lines in <code>@theme inline</code>. Left in place, they would override the tokens. Keep your fonts and any
              styles of your own. <code>init</code> tells you when this is needed.
            </p>
          </Step>
          <Step n={3} title="Add components">
            <p>Add the components your screens use, as in a new app.</p>
            <CopyableCode code="npx shadgentic add button dialog" language="bash" />
          </Step>
          <Step n={4} title="Adopt your components">
            <p>
              Moves every component you have onto Shadgentic&apos;s, which read every token (sizes, spacing and line heights, not just colours).
              Components you never changed are replaced. Your changes are kept: a value you changed, like a taller button, becomes a token proposal
              for Studio, and anything it can&apos;t merge is marked like a git conflict for you to resolve. Run it without <code>--write</code> first
              to see the report. Writing needs a clean git working tree, so the result is one diff to review.
            </p>
            <CopyableCode code={"npx shadgentic adopt\nnpx shadgentic adopt --write"} language="bash" />
            <p>
              It reads your project&apos;s style from <code>components.json</code>: a Radix project moves onto Shadgentic&apos;s Radix components and
              keeps Radix, so your call sites (<code>asChild</code>) don&apos;t change.
            </p>
          </Step>
          <Step n={5} title="Check">
            <CopyableCode code="npx shadgentic check" language="bash" />
          </Step>
        </section>
    </div>
  )
}
