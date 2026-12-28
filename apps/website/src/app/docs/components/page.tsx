// The components index: every documented component and AI Element, as plain links, with a prompt that
// explains Shadgentic to an AI assistant.

import type { Metadata } from "next"
import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"

import { DocsArticle } from "@/components/docs/article"
import { CopyPromptButtons } from "@/components/docs/copy-menu"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { COMPONENTS_DESCRIPTION, componentsIndex, INDEX_PROMPT } from "@/lib/docs/components-index"

export const metadata: Metadata = {
  title: "Components · Shadgentic",
  description: "Every shadcn/ui component and AI Element in Shadgentic, the same in Figma and in code.",
}

function List({ title, items }: { title: string; items: { title: string; href: string }[] }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-normal tracking-tight">{title}</h2>
      <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2 md:grid-cols-3">
      {items.map((i) => (
        <li key={i.href}>
          <Link href={i.href} className="underline-offset-4 hover:underline">
            {i.title}
          </Link>
        </li>
      ))}
      </ul>
    </section>
  )
}

export default function ComponentsIndex() {
  const { components, aiElements } = componentsIndex()
  const first = components[0]
  return (
    <DocsArticle
      badge="Components"
      title="Components"
      description={COMPONENTS_DESCRIPTION}
      actions={
        <>
          <CopyPromptButtons prompt={INDEX_PROMPT} />
          {first ? (
            <Link href={first.href} aria-label={`Next: ${first.title}`} className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }))}>
              <ArrowRightIcon />
            </Link>
          ) : null}
        </>
      }
    >
      <List title="Components" items={components} />
      <List title="AI Elements" items={aiElements} />
      {first ? (
        <div className="flex justify-end border-t pt-6">
          <Link href={first.href} className={cn(buttonVariants({ variant: "outline" }))}>
            {first.title}
            <ArrowRightIcon data-icon="inline-end" />
          </Link>
        </div>
      ) : null}
    </DocsArticle>
  )
}
