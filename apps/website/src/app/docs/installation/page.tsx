// Getting started: set up a project for Shadgentic, then add components one by one from the registry.
// The new-app steps are the ones the registry was verified with (a new Next.js app, `shadgentic
// init`, the stylesheet, `npx shadcn add`). The existing-project steps are not yet verified against a
// real app (TODOS.md); step 4 is `shadgentic adopt`.

import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"

import { CopyableCode } from "@/components/docs/code"
import { Badge } from "@/components/ui/badge"

export const metadata: Metadata = { title: "Getting started · Shadgentic" }

const CSS = `@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "../../styles/shadgentic.css";

@custom-variant dark (&:is(.dark *));

@layer base {
  * { @apply border-border outline-ring/50; }
  body { @apply bg-background text-foreground; }
}`

const COMPONENTS_JSON = `{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "base-nova",
  "rsc": true,
  "tsx": true,
  "tailwind": { "config": "", "css": "src/app/globals.css", "baseColor": "neutral", "cssVariables": true, "prefix": "" },
  "iconLibrary": "lucide",
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" },
  "registries": { "@shadgentic": "https://shadgentic.com/r/{style}/{name}.json" }
}`

const EXISTING_IMPORT = `@import "tailwindcss";
@import "../../styles/shadgentic.css";`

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
        <Step n={1} title="Create an app">
          <p>
            A Next.js app with Tailwind CSS. Adding Shadgentic to an app that already uses shadcn/ui? See{" "}
            <a href="#existing-project" className="underline underline-offset-4">
              Existing project
            </a>
            .
          </p>
          <CopyableCode code="npx create-next-app@latest my-app --ts --tailwind --app --src-dir" language="bash" />
        </Step>
        <Step n={2} title="Add the design system">
          <p>
            Run in the app&apos;s folder. It adds the specification (<code>design-system/</code>), the stylesheet with every token (
            <code>styles/shadgentic.css</code>), its configuration and a CI check. It never overwrites a file the app already has.
          </p>
          <CopyableCode code="npx shadgentic init ." language="bash" />
        </Step>
        <Step n={3} title="Connect the stylesheet">
          <p>Replace the contents of <code>src/app/globals.css</code> with this, then install the two packages it imports.</p>
          <CopyableCode code={CSS} language="css" />
          <CopyableCode code="npm install tw-animate-css shadcn" language="bash" />
        </Step>
        <Step n={4} title="Point the shadcn CLI at Shadgentic">
          <p>
            Create <code>components.json</code> in the app&apos;s folder. <code>style</code> picks the primitives: <code>base-nova</code> for Base UI,
            or <code>radix-nova</code> for Radix. The registry serves Shadgentic&apos;s components for either.
          </p>
          <CopyableCode code={COMPONENTS_JSON} language="json" />
        </Step>
        <Step n={5} title="Add components">
          <p>
            Add each component your screens use. Its dependencies come with it. Each component page lists its command; the{" "}
            <Link href="/docs/components" className="underline underline-offset-4">
              components
            </Link>{" "}
            page lists them all.
          </p>
          <CopyableCode code="npx shadcn@latest add @shadgentic/button @shadgentic/dialog" language="bash" />
        </Step>
        <Step n={6} title="Check">
          <p>Verifies that the contracts, the stylesheet and the recorded Figma state agree. CI runs it on every pull request.</p>
          <CopyableCode code="npx shadgentic check" language="bash" />
        </Step>
        <section id="existing-project" className="flex scroll-mt-28 flex-col gap-6 border-t pt-10">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-normal tracking-tight">Existing project</h2>
            <p className="text-muted-foreground">
              An app that already uses shadcn/ui and Tailwind CSS v4, on Base UI (<code>base-nova</code>) or Radix (<code>radix-nova</code>). Your
              customized components keep their changes.
            </p>
          </div>
          <Step n={1} title="Add the design system">
            <p>Run in the app&apos;s folder. It adds its own files and leaves the app&apos;s untouched.</p>
            <CopyableCode code="npx shadgentic init ." language="bash" />
          </Step>
          <Step n={2} title="Connect the stylesheet">
            <p>In your global CSS file, import the Shadgentic stylesheet right after Tailwind (adjust the path to where the file is):</p>
            <CopyableCode code={EXISTING_IMPORT} language="css" />
            <p>
              Then delete what <code>shadcn init</code> wrote there and Shadgentic now provides: the <code>:root</code> and <code>.dark</code> blocks
              of colour and radius values, and the <code>--color-*</code> and <code>--radius-*</code> lines in <code>@theme inline</code>. Left in
              place, they would override the tokens. Keep your fonts and any styles of your own.
            </p>
          </Step>
          <Step n={3} title="Add the registry">
            <p>
              In your existing <code>components.json</code>, add the <code>@shadgentic</code> registry (inside <code>registries</code> if the file
              already has one). Leave <code>{"{style}"}</code> and <code>{"{name}"}</code> as they are: the CLI fills in your project&apos;s style and each
              component&apos;s name, so a Radix project gets Shadgentic&apos;s Radix components.
            </p>
            <CopyableCode code={`"registries": { "@shadgentic": "https://shadgentic.com/r/{style}/{name}.json" }`} language="json" />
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
