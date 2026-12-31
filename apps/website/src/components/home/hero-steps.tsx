"use client"

// The hero's three steps: the titles always show; one title at a time opens its line below, whose words
// rise in from a blur one after another (as on vercel.com). The line stays as long as it takes to read,
// plus two seconds, then closes while the next title's opens. With reduced motion every line shows,
// still. Closed lines stay in the page (only faded and folded), so screen readers read them all.

import { Fragment, useEffect, useState } from "react"

import { cn } from "@/lib/utils"

export interface HeroStep {
  title: string
  text: string
}

/** The pause between two words rising in, and when the first one starts after the line opens (ms). */
const WORD = 25
const START = 150
/** Reading time per word (about 200 words a minute) and the time left after reading (ms). */
const READ = 300
const AFTER = 2000

const words = (text: string) => text.split(" ")
/** How long a step's line stays open: its words rising in, reading them, and two more seconds. */
const shownFor = (step: HeroStep) => START + words(step.text).length * (WORD + READ) + AFTER

export function HeroSteps({ steps, className }: { steps: HeroStep[]; className?: string }) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const t = setTimeout(() => setIndex((i) => (i + 1) % steps.length), shownFor(steps[index]!))
    return () => clearTimeout(t)
  }, [index, steps])

  return (
    <ul className={cn("w-112", className)}>
      {steps.map((s, i) => {
        const open = i === index
        return (
          <li key={s.title} className="group flex flex-col">
            <span className={cn("text-3xl tracking-tight transition-colors duration-500 motion-reduce:text-foreground", open ? "text-foreground" : "text-muted-foreground")}>{s.title}</span>
            <div className="step-text" data-open={open || undefined}>
              <div className="overflow-hidden">
                {/* A new key each time the line opens, so its words rise in again. The space below it folds with it. */}
                <p key={open ? "open" : "closed"} className="pt-0.5 pb-5 text-base text-muted-foreground group-last:pb-0">
                  {open
                    ? words(s.text).map((w, n) => (
                        <Fragment key={n}>
                          {n > 0 && " "}
                          <span className="word-in inline-block" style={{ animationDelay: `${START + n * WORD}ms` }}>
                            {w}
                          </span>
                        </Fragment>
                      ))
                    : s.text}
                </p>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
