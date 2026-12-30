import type { Metadata } from "next"
import Link from "next/link"
import { CodeIcon, ShieldCheckIcon, SparklesIcon } from "lucide-react"

import { FigmaIcon } from "@/components/icons"
import { PricingPlans } from "@/components/pricing/plans"
import { SiteFooter, SiteHeader } from "@/components/site"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { FAQ } from "@/lib/pricing"
import { cn } from "@/lib/utils"

// Measurements follow the Pricing frames of the Shadgentic Website Figma file (1440 px frame).

export const metadata: Metadata = {
  title: "Pricing · Shadgentic",
  description: "Shadgentic Studio is free during the Public Beta. Paid plans for individuals, teams and organizations after it.",
}

const column = "mx-auto w-full max-w-316 px-5 md:px-8"
const START = "/docs/installation"

const FOUNDATION = [
  { icon: FigmaIcon, title: "Figma library", text: "The Shadgentic Figma library is free for personal and commercial use." },
  { icon: CodeIcon, title: "CLI and contracts", text: "shadgentic init, adopt, check and propose, with open contract specifications and core validation." },
  { icon: ShieldCheckIcon, title: "Nothing gets deleted", text: "Downgrading or cancelling never deletes contracts, components, patterns or themes. Exports always work." },
]

export default function Pricing() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 overflow-x-clip">
        <section className={cn(column, "flex flex-col items-center gap-6 pt-16 text-center md:pt-28")}>
          <Badge variant="outline">Free during Public Beta</Badge>
          <h1 className="max-w-225 text-display-sm font-normal tracking-display text-balance md:text-display-cta">
            One platform. <br className="hidden md:block" />
            Healthier design systems.
          </h1>
          <p className="max-w-160 text-xl text-muted-foreground">
            Everything you need to define, document, govern and continuously improve your design system across Figma, code and AI.
          </p>
          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:flex-wrap md:justify-center">
            <Link href={START} className={cn(buttonVariants({ size: "lg" }))}>Get started for free</Link>
            <Link href="#compare" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>Compare plans</Link>
          </div>
        </section>

        <section className={cn(column, "pt-12 md:pt-16")}>
          <div className="flex flex-col items-start gap-6 rounded-panel bg-muted p-6 md:flex-row md:items-center md:p-8">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-background">
              <SparklesIcon className="size-5" />
            </span>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg font-semibold">Everything is free during Beta.</h2>
              <p className="text-sm text-muted-foreground">
                Use Shadgentic Studio without a subscription or credit card. Every released feature is available during our Public Beta, whatever the plan; features marked Upcoming aren’t released yet. The prices below apply after our commercial launch, when Studio needs a paid plan, and you’ll be notified before any change to your access.
              </p>
            </div>
          </div>
        </section>

        <PricingPlans />

        <section className={cn(column, "flex flex-col gap-8 pt-20 md:pt-30")}>
          <div className="flex max-w-190 flex-col gap-3">
            <h2 className="text-display-xs font-normal tracking-display md:text-display-md">The foundation stays open.</h2>
            <p className="text-xl text-muted-foreground">
              We charge for the intelligence and management of your design system, never for owning it. Your contracts, components, patterns and themes stay yours on every plan.
            </p>
          </div>
          <div className="grid items-start gap-4 md:grid-cols-3 md:gap-5">
            {FOUNDATION.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex flex-col gap-3 rounded-panel border p-6">
                <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
                  <Icon className="size-5" />
                </span>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={cn(column, "flex flex-col gap-8 pt-20 md:pt-30")}>
          <h2 className="text-display-xs font-normal tracking-display md:text-display-md">Questions and answers</h2>
          <div className="grid gap-x-12 md:grid-cols-2">
            {[FAQ.slice(0, 4), FAQ.slice(4)].map((col, i) => (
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
          <h2 className="text-display-xs font-normal tracking-tighter text-balance md:text-display-cta">Start for free during Beta.</h2>
          <p className="text-xl text-muted-foreground">Every released Studio feature, no subscription or credit card. You’ll be notified before the Beta ends.</p>
          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:flex-wrap md:justify-center">
            <Link href={START} className={cn(buttonVariants({ size: "lg" }))}>Get started for free</Link>
            <Link href="/docs" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>Read the docs</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
