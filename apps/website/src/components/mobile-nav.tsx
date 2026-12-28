"use client"

// The mobile menu (below md): a Menu button in the header opening a full-width panel under it with
// the site's main links and every documentation section. Choosing a link closes it.

import { MenuIcon, XIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { DocsNav } from "@/components/docs/docs-nav"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { NavItem, NavSection } from "@/lib/docs/nav"

export function MobileNav({ main, sections }: { main: NavItem[]; sections: NavSection[] }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="sm" className="md:hidden" />}>
        {open ? <XIcon /> : <MenuIcon />}
        Menu
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        sideOffset={14}
        alignOffset={-16}
        className="h-(--available-height) w-(--available-width) overflow-y-auto rounded-none bg-background/90 px-0 py-0 shadow-none ring-0 backdrop-blur-lg"
      >
        <div className="flex flex-col gap-8 px-6 py-6">
          <nav aria-label="Main" className="flex flex-col gap-1">
            <h4 className="pb-1 text-xs font-medium text-muted-foreground">Menu</h4>
            {main.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="py-1 text-2xl font-medium">
                {item.title}
              </Link>
            ))}
          </nav>
          <DocsNav sections={sections} onNavigate={() => setOpen(false)} className="-mx-2" />
        </div>
      </PopoverContent>
    </Popover>
  )
}
