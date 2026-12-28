"use client"

import Link from "next/link"
import { CheckIcon, MinusIcon } from "lucide-react"
import { Fragment, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { type Billing, type Cell, COLUMNS, COMPARISON, ENTERPRISE, PLANS, type Plan } from "@/lib/pricing"
import { cn } from "@/lib/utils"

const START = "/docs/installation"
/** The plan names in the comparison's header on phones, where five columns share 350 px. */
const SHORT = ["Comm.", "Pro", "Team", "Bus.", "Ent."]

function Upcoming() {
  return <Badge variant="outline">Upcoming</Badge>
}

function Features({ includes, features, className }: { includes: string; features: Plan["features"]; className?: string }) {
  return (
    <div className="flex flex-col gap-2.5 text-sm leading-none">
      <span className="text-muted-foreground">{includes}</span>
      <ul className={cn("flex flex-col gap-2.5", className)}>
        {features.map((f) => (
          <li key={f.text} className="flex min-h-4 items-start gap-2">
            <CheckIcon className="-mt-px size-4 shrink-0" />
            <span className="flex flex-wrap items-center gap-2">
              {f.text}
              {f.upcoming && <Upcoming />}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Price({ plan, billing }: { plan: Plan; billing: Billing }) {
  if (!plan.price)
    return (
      <div className="flex flex-col gap-1">
        <span className="flex h-7.5 items-baseline gap-2">
          <span className="text-price font-normal tracking-display">€0</span>
          <span className="text-sm text-muted-foreground">forever</span>
        </span>
        <span className="text-sm text-muted-foreground">No credit card required</span>
      </div>
    )
  return (
    <div className="flex flex-col gap-1">
      <span className="flex h-7.5 flex-wrap items-baseline gap-2">
        <span className="sr-only">After Beta {plan.price[billing]} a month; today</span>
        <s aria-hidden className="text-price font-normal tracking-display text-muted-foreground">{plan.price[billing]}</s>
        <span className="text-price font-normal tracking-display">€0</span>
        <span className="text-sm text-muted-foreground">/month</span>
      </span>
      <span className="text-sm text-muted-foreground">
        {billing === "yearly" ? `${plan.price.yearlyTotal} billed yearly after Beta` : "Billed monthly after Beta"}
      </span>
    </div>
  )
}

function PlanCard({ plan, billing }: { plan: Plan; billing: Billing }) {
  return (
    <div className={cn("flex flex-col gap-6 rounded-panel bg-background px-6 py-7", plan.recommended ? "border-2 border-primary" : "border")}>
      {/* The same height in every card (74 px), so prices and buttons line up when a description fits one line. */}
      <div className="flex min-h-18.5 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xl font-semibold tracking-tight">{plan.name}</h3>
          {plan.recommended && <Badge>Recommended</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">{plan.audience}</p>
      </div>
      <Price plan={plan} billing={billing} />
      <Link href={START} className={cn(buttonVariants({ variant: plan.recommended ? "default" : "outline" }), "w-full")}>
        Free during Beta
      </Link>
      <Separator />
      <Features includes={plan.includes} features={plan.features} />
    </div>
  )
}

function CellValue({ cell }: { cell: Cell }) {
  if (cell === true) return <CheckIcon className="size-4" aria-label="Included" />
  if (cell === false) return <MinusIcon className="size-4 text-muted-foreground" aria-label="Not included" />
  return <span>{cell}</span>
}

/** The billing switch, the plans and the comparison table: they share the billing period. */
export function PricingPlans() {
  const [billing, setBilling] = useState<Billing>("yearly")
  const headerPrice = (i: number) => {
    const plan = PLANS[i]
    if (i === 0) return "Free forever"
    if (!plan) return billing === "yearly" ? "Custom yearly" : "From €999/mo"
    return billing === "yearly" ? `${plan.price!.yearly}/mo yearly` : `${plan.price!.monthly}/mo`
  }
  return (
    <>
      <section className="flex flex-col items-center gap-4 px-5 pt-16 md:px-4 md:pt-20">
        <div className="flex items-center gap-3">
          <Tabs value={billing} onValueChange={(v) => setBilling(v as Billing)}>
            <TabsList className="w-60">
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
              <TabsTrigger value="yearly">Yearly</TabsTrigger>
            </TabsList>
          </Tabs>
          <Badge variant="secondary">Save 20% yearly</Badge>
        </div>
        <p className="text-sm leading-none font-medium text-muted-foreground">Prices after Beta, in EUR, excluding taxes. Today every plan is €0.</p>
      </section>

      <section className="mx-auto flex w-full max-w-316 flex-col gap-5 px-5 pt-10 md:px-8">
        <div className="grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-4">
          {PLANS.map((p) => <PlanCard key={p.name} plan={p} billing={billing} />)}
        </div>
        <div className="flex flex-col gap-6 rounded-panel border px-6 py-7 md:gap-8 md:px-8 lg:flex-row lg:items-center lg:gap-12">
          <div className="flex flex-col gap-1.5 lg:w-75 lg:shrink-0">
            <h3 className="text-xl font-semibold tracking-tight">{ENTERPRISE.name}</h3>
            <p className="text-sm text-muted-foreground">{ENTERPRISE.audience}</p>
            <span className="flex items-baseline gap-2">
              <span className="sr-only">After Beta from €999 a month; today</span>
              <s aria-hidden className="text-lg text-muted-foreground">From €999</s>
              <span className="text-lg">€0</span>
              <span className="text-sm text-muted-foreground">/month</span>
            </span>
            <p className="text-sm text-muted-foreground">{billing === "yearly" ? "Annual billing is custom." : "Billed monthly after Beta"}</p>
          </div>
          <div className="flex-1">
            <Features includes={ENTERPRISE.includes} features={ENTERPRISE.features} className="grid gap-x-6 sm:grid-cols-2" />
          </div>
          <Link href={START} className={cn(buttonVariants({ variant: "outline", size: "xs" }), "self-start lg:self-center")}>
            Free during Beta
          </Link>
        </div>
      </section>

      <section id="compare" className="mx-auto flex w-full max-w-316 scroll-mt-17 flex-col gap-8 px-5 pt-20 md:px-8 md:pt-30">
        <div className="flex flex-col gap-3">
          <h2 className="text-display-xs font-normal tracking-display md:text-display-md">Compare plans</h2>
          <p className="text-xl text-muted-foreground">Every plan, side by side. These are the entitlements planned after Beta. During Beta, every released capability is free.</p>
        </div>
        {/* On phones each row wraps: the feature on its own line, then its five values (the 390 px frames). */}
        <div className="overflow-x-auto">
          <table className="w-full table-fixed border-collapse text-left text-sm max-md:block md:min-w-200">
            <colgroup className="max-md:hidden">
              <col className="w-90" />
              {COLUMNS.map((c) => <col key={c} />)}
            </colgroup>
            <thead className="max-md:block">
              <tr className="h-18 max-md:flex max-md:h-auto">
                <th scope="col" className="max-md:hidden"><span className="sr-only">Feature</span></th>
                {COLUMNS.map((c, i) => (
                  <th key={c} scope="col" className="px-2 align-middle font-normal max-md:w-1/5 max-md:px-0 max-md:align-top">
                    <span className="flex flex-col gap-0.5">
                      <span className="text-lg font-semibold max-md:text-sm">
                        <span aria-hidden className="md:hidden">{SHORT[i]}</span>
                        <span className="max-md:sr-only">{c}</span>
                      </span>
                      <span className="text-muted-foreground max-md:pe-1 max-md:text-xs max-md:wrap-anywhere">{headerPrice(i)}</span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="max-md:block">
              {COMPARISON.map((g) => (
                <Fragment key={g.group}>
                  <tr className="max-md:block">
                    <th colSpan={COLUMNS.length + 1} scope="colgroup" className="h-18.25 pt-8 pb-3 max-md:block max-md:h-auto text-xl font-semibold tracking-tight">{g.group}</th>
                  </tr>
                  {g.rows.map((r) => (
                    <tr key={r.feature} className="h-12.25 border-b max-md:flex max-md:h-auto max-md:flex-wrap">
                      <th scope="row" className="leading-none font-medium text-muted-foreground max-md:h-8 max-md:w-full max-md:pt-3">
                        <span className="flex items-center gap-2">
                          {r.feature}
                          {r.upcoming && <Upcoming />}
                        </span>
                      </th>
                      {r.cells.map((c, i) => (
                        <td key={i} className="px-2 leading-none font-medium text-muted-foreground max-md:flex max-md:h-9 max-md:w-1/5 max-md:items-center max-md:px-0 max-md:pe-1 max-md:text-xs max-md:wrap-anywhere">
                          <CellValue cell={c} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
