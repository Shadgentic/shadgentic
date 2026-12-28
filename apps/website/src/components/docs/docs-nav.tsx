"use client"

// The documentation sidebar: sections of links, the current page highlighted.

import Link from "next/link"
import { usePathname } from "next/navigation"

import type { NavSection } from "@/lib/docs/nav"
import { cn } from "@/lib/utils"

export function DocsNav({ sections, onNavigate, className }: { sections: NavSection[]; onNavigate?: () => void; className?: string }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Documentation" className={cn("flex flex-col gap-6", className)}>
      {sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-1">
          <h4 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{section.title}</h4>
          <ul className="flex flex-col">
            {section.items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className="block rounded-md px-2 py-1 text-sm text-foreground/80 hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground"
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
