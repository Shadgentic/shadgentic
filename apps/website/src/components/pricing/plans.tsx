"use client"

import Link from "next/link"
import { CheckIcon } from "lucide-react"
import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DESIGN_SYSTEM, type Feature, monthly, ORGANIZATION, SOLO } from "@/lib/pricing"
import { cn } from "@/lib/utils"

const START = "/docs/installation"
type Billing = "monthly" | "yearly"
const euros = (n: number) => `€${n.toLocaleString("en")}`

/** A plan's features, at the bottom of its card. */
function Features({ includes, features }: { includes: string; features: Feature[] }) {
  return (
    <div className="mt-auto flex flex-col gap-2.5 pt-4 text-sm leading-none">
      <span className="text-muted-foreground">{includes}</span>
      <ul className="flex flex-col gap-2.5">
        {features.map((f) => (
          <li key={f.text} className="flex min-h-4 items-start gap-2">
            <CheckIcon className="-mt-px size-4 shrink-0" />
            <span className="flex flex-wrap items-center gap-2">
              {f.text}
              {/* The badge overlaps the line's height, so its row stays as tall as the others and the check lines up. */}
              {f.upcoming && <Badge variant="outline" className="-my-1">Upcoming</Badge>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Header({ name, audience, badge }: { name: string; audience: string; badge?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xl font-semibold tracking-tight">{name}</h3>
        {badge && <Badge>{badge}</Badge>}
      </div>
      <p className="text-sm text-muted-foreground">{audience}</p>
    </div>
  )
}

/** The design system's price after the Beta, struck through, and today's €0. */
function Price({ billing }: { billing: Billing }) {
  const months = billing === "yearly" ? DESIGN_SYSTEM.yearlyMonths : 1
  const unit = billing === "yearly" ? "/year" : "/month"
  const base = euros(DESIGN_SYSTEM.base * months)
  return (
    <div className="flex flex-col gap-1">
      <span className="flex h-7.5 flex-wrap items-baseline gap-2">
        <span className="sr-only">After Beta {base} {unit === "/year" ? "a year" : "a month"} with one approver; today</span>
        <s aria-hidden className="text-price font-normal tracking-display text-muted-foreground">{base}</s>
        <span className="text-price font-normal tracking-display">€0</span>
        <span className="text-sm text-muted-foreground">{unit}</span>
      </span>
      <span className="text-sm text-muted-foreground">{`After Beta, with 1 approver. Each extra approver ${euros(DESIGN_SYSTEM.approver * months)}${unit}; 3 approvers ${euros(monthly(3) * months)}${unit}.`}</span>
    </div>
  )
}

/** The billing switch and the three plans: Solo (free), one design system, and organizations. Monthly first: the yearly total reads as expensive. */
export function PricingPlans() {
  const [billing, setBilling] = useState<Billing>("monthly")
  const months = billing === "yearly" ? DESIGN_SYSTEM.yearlyMonths : 1
  const unit = billing === "yearly" ? "/year" : "/month"
  return (
    <>
      <section id="plans" className="flex scroll-mt-17 flex-col items-center gap-4 px-5 pt-16 md:px-4 md:pt-20">
        <div className="flex items-center gap-3">
          <Tabs value={billing} onValueChange={(v) => setBilling(v as Billing)}>
            <TabsList className="w-60">
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
              <TabsTrigger value="yearly">Yearly</TabsTrigger>
            </TabsList>
          </Tabs>
          <Badge variant="secondary">2 months free yearly</Badge>
        </div>
        <p className="text-sm leading-none font-medium text-muted-foreground">Paid plans: prices after Beta, in EUR, excluding taxes, after a 14-day trial. Today everything is €0.</p>
      </section>

      <section className="mx-auto grid w-full max-w-300 gap-4 px-5 pt-10 md:grid-cols-3 md:gap-5 md:px-8">
        <div className="flex flex-col gap-6 rounded-panel border bg-background px-6 py-7">
          <Header name={SOLO.name} audience={SOLO.audience} />
          <div className="flex flex-col gap-1">
            <span className="flex h-7.5 items-baseline gap-2">
              <span className="text-price font-normal tracking-display">€0</span>
              <span className="text-sm text-muted-foreground">{unit}</span>
            </span>
            <span className="text-sm text-muted-foreground">Free after Beta too.</span>
          </div>
          <Link href={START} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
            Start free
          </Link>
          <Features includes={SOLO.includes} features={SOLO.features} />
        </div>
        <div className="flex flex-col gap-6 rounded-panel border-2 border-primary bg-background px-6 py-7">
          <Header name={DESIGN_SYSTEM.name} audience={DESIGN_SYSTEM.audience} badge="Only approvers pay" />
          <Price billing={billing} />
          <Link href={START} className={cn(buttonVariants(), "w-full")}>
            Free during Beta
          </Link>
          <Features includes={DESIGN_SYSTEM.includes} features={DESIGN_SYSTEM.features} />
        </div>
        <div className="flex flex-col gap-6 rounded-panel border bg-background px-6 py-7">
          <Header name={ORGANIZATION.name} audience={ORGANIZATION.audience} />
          <div className="flex flex-col gap-1">
            <span className="flex h-7.5 items-baseline gap-2">
              <span className="text-sm text-muted-foreground">From</span>
              <span className="text-price font-normal tracking-display">{euros(ORGANIZATION.from * months)}</span>
              <span className="text-sm text-muted-foreground">{unit}</span>
            </span>
            <span className="text-sm text-muted-foreground">After Beta, priced for your organization. Free during Beta.</span>
          </div>
          <a href={ORGANIZATION.contact} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
            Contact us
          </a>
          <Features includes={ORGANIZATION.includes} features={ORGANIZATION.features} />
        </div>
      </section>
    </>
  )
}
