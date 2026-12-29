// The pages before and after this one in its sidebar section: arrows beside the title, and buttons
// with their titles at the end of the page. Component, pattern and AI Element pages share them.

import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { DOCS_NAV } from "@/lib/docs/nav"

type Page = { title: string; href: string }
export type Neighbours = { previous?: Page; next?: Page }

/** The pages before and after this one, in its sidebar section's order. */
export function neighbours(section: string, href: string): Neighbours {
  const items = DOCS_NAV.find((s) => s.title === section)?.items ?? []
  const i = items.findIndex((x) => x.href === href)
  return { previous: i > 0 ? items[i - 1] : undefined, next: i >= 0 ? items[i + 1] : undefined }
}

export function NeighbourArrows({ previous, next }: Neighbours) {
  return (
    <div className="flex items-center gap-2">
      {previous ? (
        <Link href={previous.href} aria-label={`Previous: ${previous.title}`} className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }))}>
          <ArrowLeftIcon />
        </Link>
      ) : null}
      {next ? (
        <Link href={next.href} aria-label={`Next: ${next.title}`} className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }))}>
          <ArrowRightIcon />
        </Link>
      ) : null}
    </div>
  )
}

export function NeighbourNav({ label, previous, next }: Neighbours & { label: string }) {
  if (!previous && !next) return null
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-3 border-t pt-6">
      {previous ? (
        <Link href={previous.href} className={cn(buttonVariants({ variant: "outline" }))}>
          <ArrowLeftIcon data-icon="inline-start" />
          {previous.title}
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={next.href} className={cn(buttonVariants({ variant: "outline" }))}>
          {next.title}
          <ArrowRightIcon data-icon="inline-end" />
        </Link>
      ) : null}
    </nav>
  )
}
