// The layout of the legal pages (privacy, terms, cookies), in the site's visual language.

import Link from "next/link"
import type { ReactNode } from "react"

import { SiteFooter, SiteHeader } from "@/components/site"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export const OPERATOR = {
  name: "Fusion Europe OÜ",
  address: "Majaka tn 26, Lasnamäe linnaosa, 11412 Tallinn, Harju maakond, Estonia",
  email: "hello@shadgentic.com",
}

export const UPDATED = "27 December 2026"

// A page whose text changes on its own schedule passes its own date; the policies share UPDATED.
export function LegalPage({ title, lead, updated = UPDATED, children }: { title: string; lead: string; updated?: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <article className="mx-auto flex w-full max-w-200 flex-col gap-12 px-5 pt-16 pb-24 md:px-8 md:pt-28 md:pb-40">
          <header className="flex flex-col items-start gap-6">
            <Badge variant="outline">Last updated {updated}</Badge>
            <h1 className="text-5xl font-normal tracking-display md:text-display-md">{title}</h1>
            <p className="text-xl text-muted-foreground">{lead}</p>
          </header>
          {children}
        </article>
      </main>
      <SiteFooter />
    </>
  )
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-normal tracking-tight">{title}</h2>
      <div className="flex flex-col gap-4 leading-7 text-muted-foreground">{children}</div>
    </section>
  )
}

export function Strong({ children }: { children: ReactNode }) {
  return <strong className="font-medium text-foreground">{children}</strong>
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 ps-6">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  )
}

export function InlineLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const style = cn("font-medium text-foreground underline underline-offset-4", className)
  return href.startsWith("/") ? (
    <Link href={href} className={style}>
      {children}
    </Link>
  ) : (
    <a href={href} className={style}>
      {children}
    </a>
  )
}
