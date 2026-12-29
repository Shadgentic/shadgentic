import type { Metadata } from "next"
import Link from "next/link"
import { CheckIcon, CodeIcon, LayoutDashboardIcon, SparklesIcon } from "lucide-react"

import { FigmaIcon } from "@/components/icons"
import { SiteFooter, SiteHeader } from "@/components/site"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { BETA, FAQ } from "@/lib/pricing"
import { cn } from "@/lib/utils"

// Measurements follow the Pricing frames of the Shadgentic Website Figma file (1440 px frame). During
// the Public Beta the page lists only what works today; paid plans replace the Beta at launch.

export const metadata: Metadata = {
  title: "Pricing · Shadgentic",
  description: "Shadgentic Studio is free during the Public Beta. Paid plans follow it; the Figma library, the CLI and the contracts stay free.",
}

const column = "mx-auto w-full max-w-316 px-5 md:px-8"
const START = "/docs/installation"
const ICONS = { Figma: FigmaIcon, Code: CodeIcon, Studio: LayoutDashboardIcon } as const

export default function Pricing() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 overflow-x-clip">
        <section className={cn(column, "flex flex-col items-center gap-6 pt-16 text-center md:pt-28")}>
          <Badge variant="outline">Public Beta</Badge>
          <h1 className="max-w-225 text-display-sm font-normal tracking-display text-balance md:text-display-cta">
            Free while <br className="hidden md:block" />
            we are in Beta.
          </h1>
          <p className="max-w-160 text-xl text-muted-foreground">
            Every released feature of Shadgentic, with no subscription or credit card, while Studio is in Public Beta.
          </p>
          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:flex-wrap md:justify-center">
            <Link href={START} className={cn(buttonVariants({ size: "lg" }))}>Get started</Link>
            <Link href="#included" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>What’s included</Link>
          </div>
        </section>

        <section id="included" className={cn(column, "flex scroll-mt-24 flex-col gap-8 pt-20 md:pt-30")}>
          <div className="flex max-w-190 flex-col gap-3">
            <h2 className="text-display-xs font-normal tracking-display md:text-display-md">What works today.</h2>
            <p className="text-xl text-muted-foreground">Everything below is released and free during the Beta.</p>
          </div>
          <div className="grid items-start gap-4 md:grid-cols-3 md:gap-5">
            {BETA.map(({ group, features }) => {
              const Icon = ICONS[group as keyof typeof ICONS]
              return (
                <div key={group} className="flex flex-col gap-4 rounded-panel border p-6">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="text-lg font-semibold">{group}</h3>
                  <ul className="flex flex-col gap-3 text-sm">
                    {features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <CheckIcon className="mt-0.5 size-4 shrink-0" />
                        <span className="text-muted-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </section>

        <section className={cn(column, "pt-12 md:pt-16")}>
          <div className="flex flex-col items-start gap-6 rounded-panel bg-muted p-6 md:flex-row md:items-center md:p-8">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-background">
              <SparklesIcon className="size-5" />
            </span>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg font-semibold">After the Beta, Studio is paid.</h2>
              <p className="text-sm text-muted-foreground">
                We will publish plans for individuals, teams and organizations, with their prices, before the commercial launch, and tell you before the Beta ends. You are charged only if you choose a plan. The Figma library, the CLI and the contracts stay free, and your design system stays in your repository and your Figma files.
              </p>
            </div>
          </div>
        </section>

        <section className={cn(column, "flex flex-col gap-8 pt-20 md:pt-30")}>
          <h2 className="text-display-xs font-normal tracking-display md:text-display-md">Questions and answers</h2>
          <div className="grid gap-x-12 md:grid-cols-2">
            {[FAQ.slice(0, 3), FAQ.slice(3)].map((col, i) => (
              <dl key={i} className="flex flex-col">
                {col.map(([q, a]) => (
                  <div key={q} className="flex flex-col gap-2 border-t py-6">
                    <dt className="text-lg font-semibold">{q}</dt>
                    <dd className="text-sm text-muted-foreground">{a}</dd>
                  </div>
                ))}
              </dl>
            ))}
          </div>
        </section>

        <section className={cn(column, "flex flex-col items-center gap-6 py-24 text-center md:py-50")}>
          <h2 className="text-display-xs font-normal tracking-tighter text-balance md:text-display-cta">Start during the Beta.</h2>
          <p className="text-xl text-muted-foreground">Every released feature, no subscription or credit card. We will tell you before the Beta ends.</p>
          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:flex-wrap md:justify-center">
            <Link href={START} className={cn(buttonVariants({ size: "lg" }))}>Get started</Link>
            <Link href="/docs" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>Read the docs</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
