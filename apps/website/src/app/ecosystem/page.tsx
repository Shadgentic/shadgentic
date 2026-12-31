import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import type { ComponentType, ReactNode } from "react"
import {
  ActivityIcon,
  ArrowRightIcon,
  BellIcon,
  CheckIcon,
  CodeIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  PlugIcon,
  SearchIcon,
  ShieldIcon,
  SparklesIcon,
  VariableIcon,
} from "lucide-react"

import { Terminal } from "@/components/home/terminal"
import { FigmaIcon } from "@/components/icons"
import { DownloadButton, SiteFooter, SiteHeader } from "@/components/site"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Measurements follow the Ecosystem page of the Shadgentic Website Figma file (1440 px frame).

export const metadata: Metadata = {
  title: "Ecosystem · Shadgentic",
  description: "Shadgentic connects Figma, code, Studio and AI agents through one set of contracts.",
}

const column = "mx-auto w-full max-w-316 px-5 md:px-8"
type Icon = ComponentType<{ className?: string }>
type Status = "available" | "beta" | "llms"

function StatusBadge({ status }: { status: Status }) {
  if (status === "available") return <Badge>Available</Badge>
  if (status === "beta") return <Badge variant="secondary">Beta</Badge>
  return <Badge variant="outline">llms.txt</Badge>
}

function IconBox({ icon: Icon, className }: { icon: Icon; className?: string }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-lg bg-muted", className)}>
      <Icon className="size-5" />
    </span>
  )
}

const PRODUCTS: { id: string; icon: Icon; status: Status; title: string; text: string }[] = [
  { id: "figma-library", icon: FigmaIcon, status: "available", title: "Figma library", text: "shadcn/ui in Figma, built from the code." },
  { id: "figma-plugin", icon: PlugIcon, status: "beta", title: "Figma plugin", text: "Send variable changes for review." },
  { id: "studio", icon: LayoutDashboardIcon, status: "beta", title: "Studio", text: "Review a change once. Both sides follow." },
  { id: "cli", icon: CodeIcon, status: "available", title: "CLI", text: "Set up, adopt, check and propose." },
  { id: "ai-agents", icon: SparklesIcon, status: "llms", title: "AI agents", text: "Contracts an agent can read and check." },
]

/** A screen from the design, exported at 2x in light and dark (public/ecosystem). */
function Shot({ name, alt }: { name: string; alt: string }) {
  return (
    <>
      <Image src={`/ecosystem/${name}-light.png`} alt={alt} width={680} height={460} className="w-full md:h-full md:object-cover dark:hidden" />
      <Image src={`/ecosystem/${name}-dark.png`} alt={alt} width={680} height={460} className="hidden w-full md:h-full md:object-cover dark:block" />
    </>
  )
}

function Feature({ id, status, title, lead, points, visual, reverse, bare }: { id: string; status: Status; title: string; lead: string; points: string[]; visual: ReactNode; reverse?: boolean; bare?: boolean }) {
  return (
    <section id={id} className={cn(column, "scroll-mt-17 pt-20 md:pt-30")}>
      <div className={cn("flex flex-col gap-8 md:items-center md:gap-20", reverse ? "md:flex-row-reverse" : "md:flex-row")}>
        <div className="flex flex-col gap-5 md:w-110 md:shrink-0">
          <StatusBadge status={status} />
          <h2 className="text-display-xs font-normal tracking-display text-balance md:text-display-sm">{title}</h2>
          <p className="text-xl text-muted-foreground">{lead}</p>
          <ul className="flex flex-col gap-2.5 text-sm leading-tight font-medium md:leading-none">
            {points.map((p) => (
              <li key={p} className="flex min-h-4 items-start gap-2">
                <CheckIcon className="-mt-px size-4 shrink-0" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className={cn("min-w-0 flex-1 overflow-hidden rounded-panel md:h-115 md:bg-muted", !bare && "bg-muted")}>{visual}</div>
      </div>
    </section>
  )
}

function TerminalVisual({ entries }: { entries: Parameters<typeof Terminal>[0]["entries"] }) {
  return (
    <div className="flex items-center justify-center md:h-115 md:p-5">
      <Terminal entries={entries} className="w-full" />
    </div>
  )
}

const UNDER: { icon: Icon; title: string; text: string }[] = [
  { icon: FileTextIcon, title: "Contracts", text: "Schemas for tokens, components, subcomponents and patterns, with their Figma bindings." },
  { icon: ShieldIcon, title: "Validation", text: "Structural and semantic checks, shared by the website, Studio, the CLI, the plugin and agents." },
  { icon: VariableIcon, title: "Token engine", text: "Aliases, color and dimension math, dependency graphs, parity and impact analysis." },
  { icon: ActivityIcon, title: "Sync", text: "Turns a Figma or code change into a proposal, checks conflicts and writes the governed CSS." },
  { icon: SearchIcon, title: "Documentation", text: "Every docs page is generated from the contracts, so it never drifts from the code." },
  { icon: BellIcon, title: "shadcn/ui updates", text: "When shadcn/ui changes a component, Shadgentic updates its contracts. Your customizations are never overwritten without a decision." },
]

export default function Ecosystem() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 overflow-x-clip">
        <section className={cn(column, "flex flex-col items-start gap-6 pt-16 md:pt-28")}>
          <Badge variant="outline">Ecosystem</Badge>
          <h1 className="text-display-sm font-normal tracking-display md:text-display-cta">
            One design system. <br className="hidden md:block" />
            Everywhere your team works.
          </h1>
          <p className="max-w-170 text-xl text-muted-foreground">
            Shadgentic connects Figma, code, Studio and AI agents through one set of contracts. Every tool reads the same tokens and components, so a change made in one place is the same everywhere.
          </p>
        </section>

        <section className={cn(column, "pt-10 md:pt-16")}>
          <div className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-5">
            {PRODUCTS.map((p) => (
              <Link key={p.id} href={`#${p.id}`} className="flex flex-col gap-3 rounded-panel border p-5 transition-colors hover:bg-muted/50 lg:h-42.5">
                <span className="flex items-center justify-between">
                  <IconBox icon={p.icon} className="size-9" />
                  <StatusBadge status={p.status} />
                </span>
                <span className="text-lg font-semibold">{p.title}</span>
                <span className="text-sm text-muted-foreground">{p.text}</span>
              </Link>
            ))}
          </div>
        </section>

        <Feature
          id="figma-library"
          status="available"
          title="shadcn/ui in Figma, built from the code."
          lead="What a designer draws is what a developer ships. Every component, part and variable is named exactly as in code."
          points={["65 components and 21 AI Elements", "1,700+ variables across 8 styles and 10 themes", "Light and dark, ready for right-to-left", "Free for personal and commercial use"]}
          visual={<Shot name="library" alt="Shadgentic components in Figma: Button, Calendar, Input, Switch and Toast." />}
        />
        <Feature
          id="figma-plugin"
          status="beta"
          reverse
          title="Propose changes from Figma."
          lead="Change token values in your file’s variables, review them in the plugin and send the ones you want, with a reason. Nothing changes in code until a reviewer approves."
          points={["Checks that the file is ready: bindings, collections and modes", "Sends related changes together, with one purpose", "Brings approved changes into your test copies", "Never edits your main library"]}
          visual={<Shot name="plugin" alt="The Shadgentic Figma plugin, with changes picked to send for review." />}
        />
        <Feature
          id="studio"
          status="beta"
          title="Review once. Both sides follow."
          lead="Studio is where a team changes its design system. A change proposed from Figma or from code is reviewed once, then the code is updated and Figma follows."
          points={["One inbox for proposals from Figma and code", "Approve a whole change or only part of it", "Every token and component, and where it’s used", "Roles and an audit log for every approval"]}
          visual={<Shot name="studio" alt="Shadgentic Studio's inbox, with a request and its review." />}
        />
        <Feature
          id="cli"
          status="available"
          reverse
          bare
          title="Set up and stay in sync from code."
          lead="shadgentic sets up your design system and checks that contracts, stylesheet and Figma agree. Developers propose changes with one command."
          points={["init creates a Next.js app with your design system", "adopt brings an existing shadcn/ui app over", "propose sends token changes to Studio", "check runs in CI on every pull request"]}
          visual={
            <TerminalVisual
              entries={[
                { command: "npx shadgentic init my-app", out: ["Next.js app ready, with your design system and starter page"], check: true },
                { command: 'npx shadgentic propose -m "Rounder cards"', out: ["1. Card: radius follows radius 2xl (rounded-2xl)", "Sent for review: studio.shadgentic.com/proposals/7c1e"], check: true },
                { command: "npx shadgentic check", out: ["Contracts, stylesheet and Figma agree"], check: true },
              ]}
            />
          }
        />
        <Feature
          id="ai-agents"
          status="llms"
          bare
          title="Built for agents, too."
          lead="Everything an agent needs is structured, named and checkable, so it builds with Shadgentic as reliably as a person."
          points={["llms.txt lists every page, component and pattern", "Component contracts instead of screenshots", "Adds only the components a design needs, from the registry", "Drift is caught by shadgentic check, in CI"]}
          visual={
            <TerminalVisual
              entries={[
                { prompt: ">", command: "Build the settings screen with Shadgentic components", out: ["Read shadgentic.com/llms.txt"], check: true },
                { command: "npx shadcn@latest add @shadgentic/card @shadgentic/input", out: ["Added card and input, wired to your tokens"], check: true },
                { command: "npx shadgentic check", out: ["Contracts, stylesheet and Figma agree"], check: true },
              ]}
            />
          }
        />

        <section className={cn(column, "flex flex-col gap-10 pt-20 md:pt-30")}>
          <div className="flex max-w-190 flex-col gap-3">
            <h2 className="text-display-xs font-normal tracking-display md:text-display-md">One set of contracts underneath.</h2>
            <p className="text-xl text-muted-foreground">
              Every tool reads the same specification: token, component and pattern contracts, checked the same way everywhere. Nothing is guessed from screenshots.
            </p>
          </div>
          <div className="grid items-start gap-4 md:grid-cols-3 md:gap-5">
            {UNDER.map(({ icon, title, text }) => (
              <div key={title} className="flex flex-col gap-3 rounded-panel border p-6">
                <IconBox icon={icon} className="size-10" />
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={cn(column, "flex flex-col items-center gap-6 py-24 text-center md:py-50")}>
          <h2 className="text-display-xs font-normal tracking-tighter text-balance md:text-display-cta">Start with the Figma library today.</h2>
          <p className="text-xl text-muted-foreground">The library is free for personal and commercial use. The plugin, Studio and the CLI build on it as they arrive.</p>
          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:flex-wrap md:justify-center">
            <DownloadButton />
            <Link href="/docs/components" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
              Explore components
              <ArrowRightIcon data-icon="inline-end" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
