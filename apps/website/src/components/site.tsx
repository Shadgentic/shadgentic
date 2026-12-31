import Link from "next/link"
import { DownloadIcon } from "lucide-react"
import type { ReactNode } from "react"

import { CookieSettingsButton } from "@/components/consent"
import { DocsNav } from "@/components/docs/docs-nav"
import { GitHubIcon, Logo } from "@/components/icons"
import { MobileNav } from "@/components/mobile-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { DOCS_NAV, MAIN_NAV } from "@/lib/docs/nav"
import { AUTHOR_URL, FIGMA_FILE_URL, GITHUB_URL } from "@/lib/site"
import { cn } from "@/lib/utils"

export const container = "mx-auto w-full max-w-[1440px] px-4 md:px-16"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-26">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="scrim-blur" />
        ))}
        <div className="scrim-fade" />
      </div>
      <div className={cn(container, "relative flex h-17 items-center justify-between")}>
        <div className="flex items-center gap-2">
          <MobileNav main={MAIN_NAV} sections={DOCS_NAV} />
          <Link href="/" aria-label="Shadgentic home">
            <Logo />
          </Link>
        </div>
        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex">
          <Link href="/docs" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Docs
          </Link>
          <Link href="/docs/components" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Components
          </Link>
          <Link href="/ecosystem" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Ecosystem
          </Link>
          <Link href="/pricing" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Pricing
          </Link>
          <Link href="/feedback" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Feedback
          </Link>
        </nav>
        <div className="flex items-center gap-2 md:gap-4">
          <ThemeToggle />
          <a
            href={GITHUB_URL}
            aria-label="GitHub"
            className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "hidden md:inline-flex")}
          >
            <GitHubIcon />
          </a>
          <a href={FIGMA_FILE_URL} className={cn(buttonVariants({ size: "sm" }), "hidden sm:inline-flex")}>
            Download for Figma
          </a>
        </div>
      </div>
    </header>
  )
}

export function SectionHeader({
  badge,
  title,
  description,
  as: Heading = "h2",
  className,
}: {
  badge: string
  title: string
  description: string
  as?: "h1" | "h2"
  className?: string
}) {
  return (
    <div className={cn("mx-auto flex max-w-200 flex-col items-center gap-3 text-center", className)}>
      <Badge variant="secondary">{badge}</Badge>
      <Heading className="text-3xl font-semibold tracking-tight text-balance">{title}</Heading>
      <p className="text-xl text-balance text-muted-foreground">{description}</p>
    </div>
  )
}

export function DownloadButton({ className, size = "lg" }: { className?: string; size?: "lg" | "default" }) {
  return (
    <a href={FIGMA_FILE_URL} className={cn(buttonVariants({ size }), className)}>
      <DownloadIcon data-icon="inline-start" />
      Download free Figma file
    </a>
  )
}

export function SiteCta() {
  return (
    <section className={cn(container, "pb-16")}>
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-primary px-6 py-16 text-center text-primary-foreground md:px-16">
        <h2 className="max-w-136 text-3xl font-semibold tracking-tight text-balance">
          Start designing. Build something bigger.
        </h2>
        <p className="max-w-136 text-xl text-balance text-primary-foreground/80">
          Get the free Shadgentic Figma library and take your first step towards a connected, contract-driven design
          system.
        </p>
        <a href={FIGMA_FILE_URL} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "mt-2")}>
          <DownloadIcon data-icon="inline-start" />
          Download free Figma file
        </a>
      </div>
    </section>
  )
}

const LEGAL = [
  { title: "Privacy policy", href: "/privacy" },
  { title: "Terms and conditions", href: "/terms" },
  { title: "Cookies policy", href: "/cookies" },
  { title: "Security", href: "/security" },
]

export function SiteFooter() {
  const link = "hover:text-foreground"
  return (
    <footer className={cn(container, "flex flex-col items-center gap-3 px-5 py-6 text-center text-sm text-muted-foreground")}>
      <p>
        Built by{" "}
        <a href={AUTHOR_URL} className="font-medium text-foreground underline underline-offset-4">
          Matmac
        </a>
        . Based on{" "}
        <a href="https://ui.shadcn.com" className="font-medium text-foreground underline underline-offset-4">
          shadcn/ui
        </a>{" "}
        · Not affiliated with it.
      </p>
      <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-4 gap-y-1">
        {LEGAL.map((l) => (
          <Link key={l.href} href={l.href} className={link}>
            {l.title}
          </Link>
        ))}
        <CookieSettingsButton className={cn(link, "cursor-pointer")} />
      </nav>
    </footer>
  )
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteCta />
      <SiteFooter />
    </>
  )
}

/** The documentation shell: the site header, the documentation sidebar (md and up) beside the page, and the footer. */
export function DocsShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <div className={cn(container, "flex flex-1 gap-12")}>
        {/* As tall as the window below the header, with no scrollbar; the list fades out at the bottom. */}
        <aside className="no-scrollbar sticky top-17 hidden docs-sidebar w-56 shrink-0 self-start overflow-y-auto pt-12 md:block">
          <DocsNav sections={DOCS_NAV} className="pb-24" />
          <div aria-hidden className="pointer-events-none sticky bottom-0 -mt-16 h-16 bg-linear-to-t from-background" />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <SiteFooter />
    </>
  )
}
