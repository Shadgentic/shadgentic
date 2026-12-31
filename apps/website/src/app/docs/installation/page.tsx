// Getting started: a new app from one command (`shadgentic init my-app`: Next.js, the design system,
// starter components and page), or Shadgentic added to an existing app (`shadgentic init .`); then
// components one by one with `shadgentic add`.

import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"

import { CopyableCode } from "@/components/docs/code"
import { Badge } from "@/components/ui/badge"

export const metadata: Metadata = { title: "Getting started · Shadgentic" }

const list = "flex list-disc flex-col gap-2 pl-5"
const steps = "flex list-decimal flex-col gap-2 pl-5"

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
              An app with Tailwind CSS v4 in a GitHub repository, with or without shadcn/ui. If it uses shadcn/ui, its style in{" "}
              <code>components.json</code> must be <code>base-nova</code> (Base UI) or <code>radix-nova</code> (Radix). At the end, every
              component reads Shadgentic&apos;s tokens, and your code, your design system and your Figma file say the same thing.
            </p>
          </div>
          <Step n={1} title="Start on a branch">
            <p>Everything Shadgentic writes then arrives as one pull request to review.</p>
            <CopyableCode code="git switch -c shadgentic" language="bash" />
          </Step>
          <Step n={2} title="Add the design system">
            <p>Run in the app&apos;s folder, then install.</p>
            <CopyableCode code={"npx shadgentic@latest init .\nnpm install"} language="bash" />
            <p>It writes:</p>
            <ul className={list}>
              <li>
                <code>design-system/</code>: your design system. The token values, the component contracts, how they map to code and to Figma,
                and the state your Figma file is brought to.
              </li>
              <li>
                <code>styles/shadgentic.css</code>: every token as a CSS variable, generated from <code>design-system/</code>. Don&apos;t edit it
                by hand, except to propose a change (step 11).
              </li>
              <li>
                <code>shadgentic.config.json</code>: where those two live.
              </li>
              <li>
                <code>.github/workflows/shadgentic.yml</code>: runs <code>shadgentic check</code> on every pull request.
              </li>
              <li>
                In your app: <code>components.json</code> pointed at Shadgentic&apos;s components (the registry is added to yours, if you have
                one), <code>lib/utils.ts</code> if you have none, the packages the stylesheet needs and <code>shadgentic</code> itself in{" "}
                <code>package.json</code>, and <code>@import</code> of the stylesheet right after Tailwind&apos;s in your global CSS.
              </li>
            </ul>
            <p>
              It never overwrites a file you wrote, and it stops if Shadgentic&apos;s own files are already there. It prints what&apos;s left to do
              by hand.
            </p>
          </Step>
          <Step n={3} title="Tidy your global CSS">
            <p>
              If your app came from <code>shadcn init</code>, delete what it wrote in your global CSS file and Shadgentic now provides: the{" "}
              <code>:root</code> and <code>.dark</code> blocks of colour and radius values, and the <code>--color-*</code> and{" "}
              <code>--radius-*</code> lines in <code>@theme inline</code>. Left in place, they override the tokens. Keep your fonts and any styles of
              your own. <code>check</code> doesn&apos;t read your global CSS, so do this even when it passes.
            </p>
            <p>
              Your global CSS is read after the stylesheet, so a value declared there wins over Shadgentic&apos;s and your code no longer
              matches Figma. To keep a value of your own, such as a smaller radius, change it in <code>styles/shadgentic.css</code> instead (
              <code>--radius-lg: 0.5rem;</code>) and send it in step 11: the token changes in code and in Figma, and the sizes made from it
              follow.
            </p>
          </Step>
          <Step n={4} title="Commit the setup">
            <CopyableCode code={'git add -A\ngit commit -m "Set up Shadgentic"'} language="bash" />
          </Step>
          <Step n={5} title="Move your components onto Shadgentic's">
            <p>Shadgentic&apos;s components read a token for every value: colours, sizes, spacing, radius and type. Pick the case that fits.</p>
            <h3 className="font-medium">Your components came from shadcn/ui</h3>
            <p>
              <code>adopt</code> compares each of your components with shadcn&apos;s original and with Shadgentic&apos;s. Run it without{" "}
              <code>--write</code> first: it only reports.
            </p>
            <CopyableCode code={"npx shadgentic adopt\nnpx shadgentic adopt --write"} language="bash" />
            <ul className={list}>
              <li>
                <strong>Replaced</strong>: you never changed it, so it becomes Shadgentic&apos;s.
              </li>
              <li>
                <strong>Merged</strong>: you changed lines Shadgentic didn&apos;t touch. Your changes are kept.
              </li>
              <li>
                <strong>Token proposal</strong>: you only swapped a value (<code>h-9</code> to <code>h-11</code>) where Shadgentic reads a token (
                <code>h-button-height-default</code>). Shadgentic&apos;s line is kept, and your value is listed in <code>shadgentic-adopt.json</code>{" "}
                to send in step 11.
              </li>
              <li>
                <strong>Conflict</strong>: anything else is marked in the file like a git conflict: Shadgentic&apos;s line under{" "}
                <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt; shadgentic</code>, shadcn&apos;s original under <code>||||||| shadcn</code> and yours under{" "}
                <code>=======</code>. Nothing of yours is overwritten.
              </li>
              <li>
                <strong>Added</strong>: components the others need, and with <code>--all</code> every Shadgentic component.
              </li>
            </ul>
            <p>
              <code>--write</code> needs a clean working tree, so its result is one diff to review. It writes the components, their shared{" "}
              <code>lib</code> and <code>hooks</code> files and <code>shadgentic-adopt.json</code>. It doesn&apos;t install packages, change the
              stylesheet or your global CSS, or send anything. Then resolve each conflict (keep Shadgentic&apos;s line unless your change matters;
              step 6 shows what your change can become), run the <code>npm install</code> it printed and review <code>git diff</code>. A Radix
              project moves onto Shadgentic&apos;s Radix components, so your call sites (<code>asChild</code>) don&apos;t change.
            </p>
            <h3 className="font-medium">You&apos;re adding components now</h3>
            <p>
              Add them from Shadgentic, as in a new app. The shadcn CLI asks before it replaces a file you already have; make your changes again
              afterwards, and step 6 sorts them out. Don&apos;t run <code>adopt</code> on components that came from Shadgentic: it compares
              them with shadcn&apos;s originals and reports conflicts that aren&apos;t there.
            </p>
            <CopyableCode code="npx shadgentic add button dialog textarea" language="bash" />
          </Step>
          <Step n={6} title="See what differs from Shadgentic">
            <p>
              Compares each component with Shadgentic&apos;s, and the stylesheet with what your design system generates. Nothing is sent and no
              sign-in is needed.
            </p>
            <CopyableCode code="npx shadgentic propose --dry-run" language="bash" />
            <CopyableCode
              code={`Not sent to Studio:
  dialog: shadow-modal isn't a design system token (layout, or a property components don't take from tokens), so it stays a code change.
  popover: ring-popover-ring-width was removed: the component no longer reads that token, so it stays a code change.
1. textarea: component.textarea.min-height follows base.spacing.8 (min-h-textarea-min-height → min-h-8)`}
              language="text"
            />
            <ul className={list}>
              <li>
                <strong>Numbered lines are token changes.</strong> You swapped a component&apos;s token class for a class on the scale, so the
                token can follow it. They go to Studio in step 11, and the value changes in code and in Figma together.
              </li>
              <li>
                <strong>&ldquo;Not sent to Studio&rdquo; lines are edits no token can hold:</strong> layout (<code>place-items-start</code>),
                opacity modifiers (<code>bg-background/80</code>), arbitrary values (<code>pb-[12px]</code>), classes of your own (
                <code>shadow-modal</code>), a token class removed, comments and markup. Kept, they make your code differ from Figma for good.
              </li>
            </ul>
            <p>To comply with Shadgentic, turn each &ldquo;Not sent&rdquo; line into one of these, then run the dry run again until only numbered lines are left:</p>
            <ul className={list}>
              <li>
                <strong>A token change.</strong> Keep the component&apos;s token class and swap it for a scale class instead. To remove
                Popover&apos;s ring, replace <code>ring-popover-ring-width</code> with <code>ring-0</code> rather than deleting it: Popover&apos;s
                ring width then follows ring width 0. Values must come from the scale: Tailwind&apos;s scale classes (<code>min-h-8</code>,{" "}
                <code>rounded-full</code>, <code>bg-blue-600</code>) work; arbitrary values (<code>rounded-[7px]</code>) and colours written by
                hand don&apos;t.
              </li>
              <li>
                <strong>Shadgentic&apos;s version.</strong> Put the file back as Shadgentic had it, from the commit where it arrived (step 5):
                <CopyableCode code="git checkout <commit> -- src/components/ui/dialog.tsx" language="bash" />
              </li>
            </ul>
          </Step>
          <Step n={7} title="Merge the setup">
            <p>
              Token changes go through Studio, which needs the setup on your default branch first. Set aside the files with numbered changes,
              uncommitted, then commit the rest. Committed, an edit is left behind when its token change is sent.
            </p>
            <CopyableCode
              code={'git stash push -- src/components/ui/textarea.tsx\ngit add -A\ngit commit -m "Shadgentic components"\ngit push -u origin shadgentic\ngh pr create --fill'}
              language="bash"
            />
            <p>
              The pull request runs the design system check. Merge it in GitHub when it&apos;s green.
            </p>
          </Step>
          <Step n={8} title="Connect it in Studio">
            <ol className={steps}>
              <li>
                Go to{" "}
                <a href="https://studio.shadgentic.com" className="underline underline-offset-4">
                  studio.shadgentic.com
                </a>{" "}
                and sign in.
              </li>
              <li>Create your organization: its name and its address (your-name.shadgentic.com).</li>
              <li>
                Install the GitHub App on this repository only. If it&apos;s already installed on your account, GitHub shows its settings instead:
                add the repository under Repository access.
              </li>
              <li>
                Name your design system and choose the repository. The setup is already on its default branch, so Studio connects straight away.
              </li>
            </ol>
            <p>
              Only Admins and the Owner can connect a repository. Studio opens pull requests in it and never merges them. More in{" "}
              <Link href="/docs/studio" className="underline underline-offset-4">
                Studio
              </Link>
              .
            </p>
          </Step>
          <Step n={9} title="Register your Figma file">
            <ol className={steps}>
              <li>
                Get the Shadgentic plugin. Until it&apos;s on Figma Community, download it from Studio (its first page has the button; later it&apos;s in Settings, under Figma plugin) and
                unzip it, or run <code>npx shadgentic plugin</code>. In the Figma desktop app, choose Plugins, then Development, then{" "}
                <strong>Import plugin from manifest…</strong>, and pick <code>manifest.json</code> in the Shadgentic folder.
              </li>
              <li>
                Make a fresh copy of the{" "}
                <Link href="/docs/figma" className="underline underline-offset-4">
                  Shadgentic library
                </Link>{" "}
                and open it.
              </li>
              <li>
                Run the Shadgentic plugin. In Figma, choose Share, then Copy link, paste the link in the plugin and choose{" "}
                <strong>Link file &amp; Sign in</strong>. Allow the file in Studio when your browser opens it.
              </li>
              <li>
                The plugin lists what it changes to match your design system. Give the file a name and choose{" "}
                <strong>Update &amp; register</strong>.
              </li>
              <li>Merge the pull request Studio opens. This copy is now your main library.</li>
            </ol>
          </Step>
          <Step n={10} title="Sign in from the terminal">
            <CopyableCode code="npx shadgentic login" language="bash" />
            <p>Your browser opens Studio: allow the sign-in there. Changes you propose from code are then sent as you.</p>
          </Step>
          <Step n={11} title="Send your token changes">
            <p>
              Bring back the files you set aside and make any stylesheet change from step 3, then propose them with the reason for the change.
            </p>
            <CopyableCode code={'git switch main && git pull\ngit stash pop\nnpx shadgentic propose -m "Why this change"'} language="bash" />
            <p>
              <code>propose</code> writes each change in its final form: the component goes back to its token class, and the token follows your
              value in the design system, the stylesheet and the Figma values. It asks which changes to send (Enter sends them all), commits them
              on a new branch, pushes it and sends the request to Studio. Press Enter to open its pull request. Then:
            </p>
            <ol className={steps}>
              <li>A Reviewer, an Admin or the Owner approves the request in Studio.</li>
              <li>
                Someone merges its pull request in GitHub. The terminal says so and puts you back on your branch, up to date. If you closed it,
                run <code>npx shadgentic propose --finish</code>.
              </li>
              <li>Open your main library with the plugin: it brings the change in within a minute, and the request shows Done.</li>
            </ol>
            <p>
              <code>adopt</code>&apos;s token proposals are sent one by one from <code>shadgentic-adopt.json</code>: its <code>token</code> and{" "}
              <code>to</code>, for each line. Each request must be merged before the next.
            </p>
            <CopyableCode code={'npx shadgentic propose --token component.button.height.default --alias base.spacing.11 -m "Taller buttons"'} language="bash" />
          </Step>
          <Step n={12} title="Check">
            <CopyableCode code={"npx shadgentic check\nnpx shadgentic propose --dry-run"} language="bash" />
            <p>
              <code>check</code> confirms your design system is valid and that the stylesheet declares every token with its value for Tailwind. It
              fails on a problem; &ldquo;Figma is behind&rdquo; is only a warning. It doesn&apos;t read your components or your global CSS: the dry
              run does the components, and should now say your components and stylesheet match Shadgentic&apos;s. From here on, changes start in
              Figma or in code and reach both through Studio.
            </p>
          </Step>
        </section>
    </div>
  )
}
