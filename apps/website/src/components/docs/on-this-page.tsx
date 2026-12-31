"use client"

import { useEffect, useState } from "react"

import { cn } from "@/lib/cn"

/** Where a section counts as being read: just below the site header and this bar (sections' scroll-mt-40). */
const READ_LINE = 161

/**
 * A page's section links. The bar sticks below the site header with its links level with the
 * documentation sidebar's first item, and the section being read is marked (the first one until
 * another reaches the top; the last one once the page is scrolled to its end).
 */
export function OnThisPage({ items }: { items: readonly (readonly [id: string, label: string])[] }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.[0])
  useEffect(() => {
    const update = () => {
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      let current = items[0]?.[0]
      for (const [id] of items) {
        const top = document.getElementById(id)?.getBoundingClientRect().top
        if (top !== undefined && top <= READ_LINE) current = id
      }
      setActive(atEnd ? items.at(-1)?.[0] : current)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [items])
  return (
    // Not stuck, the bar sits where it did (its pt-12 is offset by -mt-12, so it starts where the header ends); stuck under the 68 px header, its links are at 116 px.
    <nav aria-label="On this page" className="no-scrollbar sticky top-17 z-30 -mt-12 -mb-6 flex gap-x-4 overflow-x-auto border-b bg-background pt-12 pb-3 text-sm whitespace-nowrap">
      {items.map(([id, label]) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={id === active ? "location" : undefined}
          className={cn("text-muted-foreground hover:text-foreground hover:underline hover:underline-offset-4", id === active && "font-medium text-foreground")}
        >
          {label}
        </a>
      ))}
    </nav>
  )
}
