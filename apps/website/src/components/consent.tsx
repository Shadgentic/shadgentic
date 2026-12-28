"use client"

// Cookie consent for shadgentic.com: the visitor's choice lives in one first-party cookie (sg_consent,
// 12 months). Analytics (Vercel Web Analytics and Speed Insights) load only after the visitor allows them;
// until then nothing but the strictly necessary storage is used. The banner asks once, with Accept, Reject
// and Customize equally available; the footer's Cookie settings and the Cookies policy reopen the choice.

import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import Link from "next/link"
import { createContext, useCallback, useContext, useState, useSyncExternalStore, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

const COOKIE = "sg_consent"
const MAX_AGE = 60 * 60 * 24 * 365
/** Bump when the categories change: an earlier choice is asked again. */
const VERSION = 1

interface Choice {
  analytics: boolean
}

const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
function read(): string {
  const m = document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]*)`))
  return m ? decodeURIComponent(m[1]!) : ""
}
function parse(raw: string): Choice | null {
  try {
    const v = JSON.parse(raw) as { v?: number; analytics?: unknown }
    return v.v === VERSION && typeof v.analytics === "boolean" ? { analytics: v.analytics } : null
  } catch {
    return null
  }
}
function save(choice: Choice) {
  const value = encodeURIComponent(JSON.stringify({ v: VERSION, analytics: choice.analytics, at: new Date().toISOString() }))
  document.cookie = `${COOKIE}=${value}; Max-Age=${MAX_AGE}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`
  listeners.forEach((l) => l())
}

const ConsentContext = createContext<{ open: () => void }>({ open: () => {} })

/** Opens the cookie preferences (the footer's Cookie settings, the Cookies policy). */
export function useCookieSettings() {
  return useContext(ConsentContext).open
}

export function CookieSettingsButton({ className }: { className?: string }) {
  const open = useCookieSettings()
  return (
    <button type="button" onClick={open} className={className}>
      Cookie settings
    </button>
  )
}

export function ConsentProvider({ children }: { children: ReactNode }) {
  // The cookie as the browser has it; "" on the server, so the banner never flashes for a returning visitor.
  const raw = useSyncExternalStore(subscribe, read, () => null)
  const choice = raw === null ? null : parse(raw)
  const undecided = raw !== null && choice === null
  const [open, setOpen] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const openSettings = useCallback(() => {
    setAnalytics(parse(read())?.analytics ?? false)
    setOpen(true)
  }, [])
  const decide = (c: Choice) => {
    save(c)
    setOpen(false)
  }

  return (
    <ConsentContext.Provider value={{ open: openSettings }}>
      {children}
      {choice?.analytics && (
        <>
          <Analytics />
          <SpeedInsights />
        </>
      )}

      {undecided && !open && (
        <section
          aria-label="Cookies"
          className="fixed inset-x-4 bottom-4 z-50 flex flex-col gap-4 rounded-panel border bg-background p-6 shadow-stage md:inset-x-auto md:right-6 md:bottom-6 md:w-110"
        >
          <div className="flex flex-col gap-1.5">
            <h2 className="text-lg font-semibold">We use cookies</h2>
            <p className="text-sm text-muted-foreground">
              Strictly necessary cookies keep the site working. With your permission we also measure visits and page speed, to make Shadgentic better. Read the{" "}
              <Link href="/cookies" className="font-medium text-foreground underline underline-offset-4">
                Cookies policy
              </Link>
              .
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => decide({ analytics: true })}>Accept all</Button>
            <Button variant="outline" onClick={() => decide({ analytics: false })}>
              Reject all
            </Button>
            <Button variant="ghost" onClick={openSettings}>
              Customize
            </Button>
          </div>
        </section>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cookie settings</DialogTitle>
            <DialogDescription>
              Choose which cookies Shadgentic may use. You can change this at any time from Cookie settings in the footer.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
              <div className="flex flex-col gap-1">
                <Label htmlFor="consent-necessary">Strictly necessary</Label>
                <p className="text-sm text-muted-foreground">Your theme and this choice. Always on, as the site needs them.</p>
              </div>
              <Switch id="consent-necessary" checked disabled />
            </div>
            <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
              <div className="flex flex-col gap-1">
                <Label htmlFor="consent-analytics">Analytics</Label>
                <p className="text-sm text-muted-foreground">
                  Visits and page speed, measured by Vercel Web Analytics and Speed Insights, without advertising or cross-site tracking.
                </p>
              </div>
              <Switch id="consent-analytics" checked={analytics} onCheckedChange={setAnalytics} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => decide({ analytics: false })}>
              Reject all
            </Button>
            <Button onClick={() => decide({ analytics })}>Save choices</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConsentContext.Provider>
  )
}
