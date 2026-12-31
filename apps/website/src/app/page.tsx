import Image from "next/image"
import Link from "next/link"
import {
  ArrowRightIcon,
  DownloadIcon,
  LanguagesIcon,
  LayersIcon,
  MoonIcon,
  PaletteIcon,
  SparklesIcon,
  VariableIcon,
} from "lucide-react"
import type { ComponentType, ReactNode } from "react"

import { HeroSteps } from "@/components/home/hero-steps"
import { Terminal } from "@/components/home/terminal"
import { SiteFooter, SiteHeader } from "@/components/site"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { FIGMA_FILE_URL, PLUGIN_DOWNLOAD_URL, STUDIO_URL } from "@/lib/site"
import { cn } from "@/lib/utils"

// Measurements follow the Homepage redesign page of the Shadgentic Website Figma file (1440 px frame):
// a 1200 px content column, sections 160 px apart.

/** The homepage's column: its content 1200 px wide at most. */
const column = "mx-auto w-full max-w-316 px-5 md:px-8"

/** A screen from the design, exported at 2x in light and dark (public/home). */
function Shot({ name, alt, width, height, className, priority }: { name: string; alt: string; width: number; height: number; className?: string; priority?: boolean }) {
  return (
    <>
      <Image src={`/home/${name}-light.png`} alt={alt} width={width} height={height} priority={priority} className={cn("dark:hidden", className)} />
      <Image src={`/home/${name}-dark.png`} alt={alt} width={width} height={height} priority={priority} className={cn("hidden dark:block", className)} />
    </>
  )
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 overflow-x-clip">
        <Hero />
        <Stage />
        <Sources />
        <Review />
        <OnePlace />
        <FromCode />
        <Library />
        <GetStarted />
      </main>
      <SiteFooter />
    </>
  )
}

function Ctas({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center", className)}>
      <Link href="#get-started" className={cn(buttonVariants({ size: "lg" }))}>
        Get started free
      </Link>
      <Link href="/docs/components" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
        Explore components
        <ArrowRightIcon data-icon="inline-end" />
      </Link>
    </div>
  )
}

function Heading({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("text-4xl font-normal tracking-display text-balance md:text-display", className)}>{children}</h2>
}

const br = <br className="hidden md:block" />

const STEPS = [
  { title: "Designers propose from Figma", text: "Change variables as you always do. The plugin sends the ones you pick to Studio, with a reason." },
  { title: "Developers propose from code", text: "Change a component’s classes and run shadgentic propose. Only token changes are sent." },
  { title: "Studio keeps both in sync", text: "One review. Once it’s merged, the code updates and Figma follows." },
]

function Hero() {
  return (
    <section className={cn(column, "flex flex-col pt-8 md:pt-10")}>
      <Badge variant="outline" className="self-start md:self-center">Public Beta · Free while we test</Badge>
      <div className="flex flex-col gap-10 pt-12 md:flex-row md:items-end md:justify-between md:pt-24">
        <div className="flex max-w-155 flex-col gap-5 md:gap-8">
          <h1 className="text-display-hero-sm tracking-tighter md:text-display-hero">
            One design system. {br}
            Built for humans {br}
            and agents.
          </h1>
          <p className="text-xl text-muted-foreground">
            Designers propose changes from Figma. Developers propose them from code. Studio reviews both, so Figma and code stay one source of truth, always in sync.
          </p>
          <Ctas />
        </div>
        <HeroSteps steps={STEPS} className="hidden pb-2 md:block" />
      </div>
    </section>
  )
}

function Stage() {
  return (
    // On phones a 720 px crop of the screen, faded right and down.
    <section className="mx-auto h-110 w-full max-w-288 overflow-hidden px-5 pt-16 mask-r-from-75% mask-b-from-55% md:h-225 md:overflow-visible md:px-4 md:pt-30 md:mask-none">
      <div className="relative isolate w-180 md:w-auto">
        <div aria-hidden className="beam beam-glow absolute -inset-6 -z-10 rounded-panel" />
        <div aria-hidden className="beam beam-line absolute -inset-px -z-10 rounded-2xl" />
        <div className="relative overflow-hidden rounded-2xl shadow-stage">
          <Shot name="stage" alt="Shadgentic Studio's dashboard: requests that need review, the pipeline, sync health and recent activity." width={1120} height={797} priority className="w-full" />
          {/* The border is drawn over the screen, so the image keeps its full 1120 px. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl border" />
        </div>
        {/* The bottom fades into the page, over the screen, the beam and the shadow alike (a mask would clip them). */}
        <div aria-hidden className="absolute -inset-x-24 -bottom-24 h-1/2 bg-linear-to-b from-transparent to-background to-70%" />
      </div>
    </section>
  )
}

const SOURCES = [
  ["From Figma", "Designers change variables as usual. The plugin sends the changes they pick to Studio, with a reason."],
  ["From code", "Developers change a component’s classes and run shadgentic propose. Token changes go to Studio; nothing else is sent silently."],
  ["Always in sync", "One review in Studio. Once merged, the code is updated and Figma follows, so both stay the source of truth."],
]

function Sources() {
  return (
    <section className={cn(column, "flex flex-col gap-5 pt-24 md:gap-6 md:pt-40")}>
      <Heading>Figma and code. {br}Both the source of truth.</Heading>
      <p className="max-w-160 text-xl text-muted-foreground">
        Anyone can propose a change: designers from Figma, developers from code. Studio reviews it once, and both sides update. Always in sync.
      </p>
      {/* The export runs 50 px past the composition on each side and 20 px below it (the plugin panel overhangs it): the margins keep the composition on the column. */}
      <div className="hidden md:-mx-12.5 md:-mb-5 md:block">
        <Shot name="sources" alt="A change sent from the Figma plugin, a change proposed from the terminal, and both waiting for review in Studio." width={1300} height={720} className="w-full" />
      </div>
      {/* On phones each source shows its own picture above its text. */}
      {SOURCES.map(([title, text], i) => (
        <div key={title} className="flex flex-col gap-5 md:hidden">
          {i === 0 && <Shot name="plugin-mobile" alt="The Shadgentic Figma plugin, with changes picked to send for review." width={350} height={420} className="w-full" />}
          {i === 1 && (
            <Terminal
              title="~/unvrsl-app"
              entries={[{ command: 'npx shadgentic propose -m "Taller buttons for touch"', out: ["1. Button: height default follows spacing 11 (h-11)", "Pushed shadgentic/button-height and opened pull request #12.", "Waiting for design approval and merge…"], check: true }]}
            />
          )}
          {i === 2 && <Shot name="studio-mobile" alt="Shadgentic Studio's inbox, with a request waiting for review." width={350} height={360} className="w-full" />}
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      ))}
      <div className="hidden gap-8 md:grid md:grid-cols-3 md:gap-12">
        {SOURCES.map(([title, text]) => (
          <div key={title} className="flex flex-col gap-2">
            <h3 className="text-lg font-semibold">{title}</h3>
            <p className="text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

const REVIEW = ["Where it shows up", "Light and dark preview", "Safety checks", "Approve in part", "Out-of-date detection"]

function Review() {
  return (
    <section className="mx-auto flex w-full max-w-360 flex-col gap-5 ps-5 pt-24 md:flex-row md:gap-14 md:ps-30 md:pt-40">
      <div className="order-2 flex shrink-0 flex-col gap-5 pe-5 md:order-none md:w-85 md:gap-12 md:pt-33 md:pe-0">
        <p className="text-xl text-muted-foreground">
          Every change, from Figma or from code, shows where it lands in light and dark before anyone approves it.
        </p>
        <div className="flex flex-col gap-2.5 text-sm">
          <span className="text-muted-foreground">In every review</span>
          {REVIEW.map((x) => (
            <span key={x} className="leading-none font-medium text-muted-foreground">{x}</span>
          ))}
        </div>
      </div>
      {/* On phones the heading comes first and the screen is a crop, faded right and down. */}
      <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-10">
        <Heading className="order-1 pe-5 md:order-none md:pe-4">Review every change {br}before it reaches code.</Heading>
        <div className="order-3 h-105 overflow-hidden mask-r-from-65% mask-b-from-55% md:order-none md:h-auto md:overflow-visible md:mask-none">
          <Shot name="review" alt="A request in Studio: its progress, the change in light and dark mode, where it shows up and the safety check." width={924} height={640} className="w-180 max-w-none md:w-231" />
        </div>
      </div>
    </section>
  )
}

const PLACES = [
  { name: "tokens", title: "Tokens", text: "Every token with its light and dark value, and every place it is used." },
  { name: "components", title: "Components", text: "Each component’s parts, the tokens it reads and its states." },
  { name: "updates", title: "Updates in Figma", text: "Approved changes go back to your test copies and are checked on arrival." },
  { name: "files", title: "Figma files", text: "Register your main library and test copies, then connect the plugin." },
]

function OnePlace() {
  return (
    <section className={cn(column, "flex flex-col gap-5 pt-24 md:gap-14 md:pt-40")}>
      <Heading>One place for your {br}design system.</Heading>
      <div className="grid gap-5 md:grid-cols-2 md:gap-6">
        {PLACES.map((p) => (
          <div key={p.title} className="relative flex flex-col overflow-hidden rounded-panel bg-muted pb-10 md:h-135 md:pb-0">
            {/* The border is drawn over the card, so the image keeps its full width. */}
            <div aria-hidden className="pointer-events-none absolute inset-0 z-10 rounded-panel border" />
            <Shot name={p.name} alt={`Studio: ${p.title}`} width={588} height={420} className="w-full" />
            <div className="-mt-1 flex flex-col gap-1.5 px-6 md:px-12">
              <h3 className="text-xl font-semibold tracking-tight">{p.title}</h3>
              <p className="text-sm text-muted-foreground">{p.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

const COMMANDS = [
  ["shadgentic adopt", "Bring an existing shadcn/ui app over. Value tweaks become token proposals, other changes are merged, conflicts wait for review. Base UI and Radix."],
  ["shadgentic propose", "Change a component’s classes, then propose them. Class swaps become token changes in your own pull request, reviewed in Studio, and Figma gets them too once approved."],
  ["shadgentic check", "Verify that contracts, the stylesheet and the recorded Figma state agree. Run it in CI."],
]

function FromCode() {
  return (
    <section className={cn(column, "flex flex-col gap-5 pt-24 md:gap-14 md:pt-40")}>
      <Heading>Developers propose {br}from code.</Heading>
      <div className="flex flex-col gap-5 md:flex-row md:gap-16">
        <Terminal
          className="md:w-160 md:shrink-0"
          entries={[
            { command: "npx shadgentic adopt", out: ["Kept your customizations, conflicts marked for review"], check: true },
            { command: 'npx shadgentic propose -m "Rounder cards"', out: ["1. Card: radius follows radius 2xl (rounded-2xl)", "Pushed shadgentic/card-radius and opened pull request #7.", "✓ Approved in Studio by Mat", "✓ Merged", "Back on main, pulled 1 commit: your Card radius change."], check: true },
            { command: "npx shadgentic check", out: ["Contracts, stylesheet and Figma agree"], check: true },
          ]}
        />
        <div className="flex flex-col gap-5 md:gap-10 md:pt-6">
          {COMMANDS.map(([command, text]) => (
            <div key={command} className="flex flex-col gap-1.5 md:gap-2">
              <code className="font-mono text-command">{command}</code>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const FEATURES: { icon: ComponentType<{ className?: string }>; title: string; text: string }[] = [
  { icon: LayersIcon, title: "65 components", text: "Every shadcn/ui component and part, named as in code, with real default content." },
  { icon: SparklesIcon, title: "21 AI Elements", text: "Prompt input, chat, chain of thought, code blocks and more for AI products." },
  { icon: VariableIcon, title: "1,700+ variables", text: "Color, spacing, radius, type and shadows. No raw values in any component." },
  { icon: PaletteIcon, title: "8 styles, 10 themes", text: "Nova, Vega, Maia, Lyra, Mira, Luma, Sera and Rhea, plus base colors and accents." },
  { icon: MoonIcon, title: "Light and dark", text: "Switch one variable mode and the whole design follows." },
  { icon: LanguagesIcon, title: "Ready for RTL", text: "Every component has an RTL variant, with Arabic type that renders correctly." },
]

function Library() {
  return (
    <section className={cn(column, "flex flex-col gap-8 pt-24 md:gap-14 md:pt-40")}>
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <Heading>Everything shadcn/ui ships, {br}as Figma components.</Heading>
        <p className="text-sm text-muted-foreground md:w-95">
          Built from shadcn’s code, not screenshots. Named like the code, nested like the JSX, bound to variables.
        </p>
      </div>
      <div className="grid gap-7 sm:grid-cols-2 md:grid-cols-3 md:gap-12">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex flex-col gap-2 md:gap-2.5">
            <Icon className="size-6" />
            <h3 className="text-lg font-semibold">{title}</h3>
            <p className="text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

const outline = cn(buttonVariants({ variant: "outline" }))
const textLink = "text-sm underline underline-offset-4"

/** The three steps to start testing: the Figma file, the plugin, Studio. Each has its link. */
const START: { title: string; beta?: boolean; text: string; action: ReactNode; more?: ReactNode }[] = [
  {
    title: "Get the Figma library",
    text: "Duplicate the free Shadgentic file from Figma Community. It becomes your design system’s library.",
    action: (
      <a href={FIGMA_FILE_URL} className={outline}>
        Get the Figma file
        <ArrowRightIcon data-icon="inline-end" />
      </a>
    ),
  },
  {
    title: "Add the Figma plugin",
    beta: true,
    text: "Download the plugin and import it in the Figma desktop app. It sends the variable changes you pick for review.",
    action: (
      <a href={PLUGIN_DOWNLOAD_URL} className={outline}>
        <DownloadIcon data-icon="inline-start" />
        Download the plugin
      </a>
    ),
    more: (
      <Link href="/docs/figma-plugin" className={textLink}>
        How to add it
      </Link>
    ),
  },
  {
    title: "Open Studio",
    text: "Sign in, connect your GitHub repository and your Figma file, and review your first change.",
    action: (
      <a href={STUDIO_URL} className={outline}>
        Open Studio
        <ArrowRightIcon data-icon="inline-end" />
      </a>
    ),
    more: (
      <Link href="/docs/installation" className={textLink}>
        Installation guide
      </Link>
    ),
  },
]

function GetStarted() {
  return (
    <section id="get-started" className={cn(column, "flex scroll-mt-17 flex-col gap-8 py-30 md:gap-14 md:py-50")}>
      <div className="flex flex-col items-center gap-5 text-center md:gap-6">
        <h2 className="text-display-sm font-normal tracking-tighter text-balance md:text-display-cta">Start testing today.</h2>
        <p className="text-xl text-muted-foreground">Shadgentic is in Public Beta. Everything is free while we test it together.</p>
      </div>
      <ol className="grid gap-4 md:grid-cols-3 md:gap-5">
        {START.map((s, i) => (
          <li key={s.title} className="flex flex-col gap-3 rounded-panel border p-6">
            <span className="flex size-8 items-center justify-center rounded-full bg-muted text-sm font-medium">{i + 1}</span>
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              {s.title}
              {s.beta && <Badge variant="secondary">Beta</Badge>}
            </h3>
            <p className="text-sm text-muted-foreground">{s.text}</p>
            <div className="mt-auto flex flex-wrap items-center gap-4 pt-3">
              {s.action}
              {s.more}
            </div>
          </li>
        ))}
      </ol>
      <p className="text-center text-sm text-muted-foreground">
        Developers start from code with <code className="font-mono">npx shadgentic@latest init my-app</code>, or bring an existing shadcn/ui app
        over with <code className="font-mono">npx shadgentic adopt</code>.{" "}
        <Link href="/docs/cli" className="underline underline-offset-4">
          The CLI
        </Link>
      </p>
    </section>
  )
}
