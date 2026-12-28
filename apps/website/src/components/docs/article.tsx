// A written documentation page (Introduction, CLI, Theming…): the page header and its sections.

import type { ReactNode } from "react"

import { Badge } from "@/components/ui/badge"

export function DocsArticle({ badge = "Docs", title, description, actions, children }: { badge?: string; title: string; description: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <article className="flex max-w-232 flex-col gap-10 py-12 md:py-16">
      <header className="flex flex-col gap-3">
        <Badge variant="secondary" className="self-start">
          {badge}
        </Badge>
        <h1 className="text-4xl font-normal tracking-tight">{title}</h1>
        <p className="text-xl text-balance text-muted-foreground">{description}</p>
        {actions ? <div className="flex flex-wrap gap-2 pt-2">{actions}</div> : null}
      </header>
      {children}
    </article>
  )
}

export function ArticleSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 leading-7 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-sm [&_li]:ms-6 [&_ul]:list-disc">
      <h2 className="text-2xl font-normal tracking-tight">{title}</h2>
      {children}
    </section>
  )
}
