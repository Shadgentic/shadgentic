import type { Metadata } from "next"
import { ShieldCheckIcon, SparklesIcon, UsersIcon } from "lucide-react"

import { FeedbackForm } from "@/components/feedback/form"
import { SiteFooter, SiteHeader } from "@/components/site"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

// Measurements follow the Feedback redesign frames of the Shadgentic Website Figma file (1440 px and 390 px frames).

export const metadata: Metadata = {
  title: "Feedback · Shadgentic",
  description: "Tell us what you really think of Shadgentic. Anonymous: no account, no email, no tracking.",
}

const column = "mx-auto w-full max-w-316 px-5 md:px-8"

const PROMISES = [
  { icon: ShieldCheckIcon, title: "Truly anonymous", text: "We never ask who you are, and nothing ties a message back to you." },
  { icon: UsersIcon, title: "Read by a human", text: "Every message is read by the person building Shadgentic, not by a bot or a ticket queue." },
  { icon: SparklesIcon, title: "Shapes what ships next", text: "The most requested changes go straight into the plan for the library, the plugin and Studio." },
]

export default function Feedback() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 overflow-x-clip">
        <section className={cn(column, "flex flex-col items-center gap-6 pt-16 text-center md:pt-28")}>
          <Badge variant="outline">Anonymous feedback</Badge>
          <h1 className="max-w-225 text-display-sm font-normal tracking-display text-balance md:text-display-cta">Tell us what you really think.</h1>
          <p className="max-w-150 text-xl text-muted-foreground">
            No account, no email, no tracking. Just your honest take on Shadgentic, and what would make it better.
          </p>
        </section>

        <section className={cn(column, "flex justify-center pt-10 md:pt-16")}>
          <FeedbackForm />
        </section>

        <section className={cn(column, "grid gap-8 pt-16 pb-20 md:grid-cols-3 md:gap-12 md:pt-24 md:pb-30")}>
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex flex-col gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
                <Icon className="size-5" />
              </span>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
