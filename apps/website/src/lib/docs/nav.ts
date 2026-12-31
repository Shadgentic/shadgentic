// The documentation navigation: the left sidebar on docs pages and the mobile menu on every page.
// Built from the documented components and patterns (the same registries the routes check), so a
// new page appears here without a hand-written entry.

import { documented } from "@/content/components"
import { documentedPatterns } from "@/content/patterns"
import { FIGMA_FILE_URL } from "@/lib/site"

export interface NavItem {
  title: string
  href: string
}

export interface NavSection {
  title: string
  items: NavItem[]
}

const byTitle = (a: NavItem, b: NavItem) => a.title.localeCompare(b.title)
const patterns = Object.entries(documentedPatterns).map(([slug, p]) => ({ ai: p.path[0] === "ai", title: p.title, href: `/docs/patterns/${slug}` }))

export const DOCS_NAV: NavSection[] = [
  {
    title: "Getting Started",
    items: [
      { title: "Introduction", href: "/docs" },
      { title: "Installation", href: "/docs/installation" },
      { title: "Figma plugin", href: "/docs/figma-plugin" },
      { title: "CLI", href: "/docs/cli" },
      { title: "Theming", href: "/docs/theming" },
      { title: "Tokens", href: "/docs/tokens" },
      { title: "Figma", href: "/docs/figma" },
      { title: "Studio", href: "/docs/studio" },
      { title: "AI and LLMs", href: "/docs/llms" },
    ],
  },
  { title: "Components", items: Object.entries(documented).map(([slug, c]) => ({ title: c.title, href: `/docs/components/${slug}` })).sort(byTitle) },
  { title: "Patterns", items: patterns.filter((p) => !p.ai).map(({ title, href }) => ({ title, href })).sort(byTitle) },
  { title: "AI Elements", items: patterns.filter((p) => p.ai).map(({ title, href }) => ({ title, href })).sort(byTitle) },
]

/** The site's main links, first in the mobile menu. */
export const MAIN_NAV: NavItem[] = [
  { title: "Home", href: "/" },
  { title: "Docs", href: "/docs" },
  { title: "Components", href: "/docs/components" },
  { title: "Ecosystem", href: "/ecosystem" },
  { title: "Pricing", href: "/pricing" },
  { title: "Feedback", href: "/feedback" },
  // The header's Download for Figma button is hidden on small screens.
  { title: "Download for Figma", href: FIGMA_FILE_URL },
]
