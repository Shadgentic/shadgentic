import type { Metadata } from "next"

import { CookieSettingsButton } from "@/components/consent"
import { InlineLink, LegalPage, LegalSection, OPERATOR, Strong } from "@/components/legal"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Cookies policy · Shadgentic",
  description: "The cookies and similar storage Shadgentic uses, and how to choose which ones it may use.",
}

const STORAGE: { name: string; kind: string; purpose: string; duration: string }[] = [
  { name: "sg_consent", kind: "Strictly necessary · cookie", purpose: "Remembers your cookie choice.", duration: "12 months" },
  { name: "theme", kind: "Strictly necessary · local storage", purpose: "Remembers light or dark mode.", duration: "Until you clear it" },
  { name: "sidebar_state", kind: "Strictly necessary · cookie", purpose: "Remembers whether a sidebar in the component examples is open.", duration: "7 days" },
  { name: "sg_session", kind: "Strictly necessary · cookie", purpose: "Keeps you signed in to Studio. Set only if you sign in.", duration: "30 days" },
  { name: "sg_oauth", kind: "Strictly necessary · cookie", purpose: "Protects the GitHub sign-in to Studio while it happens.", duration: "10 minutes" },
]

export default function Cookies() {
  return (
    <LegalPage title="Cookies policy" lead="The cookies and similar storage Shadgentic uses, and how you choose which ones it may use.">
      <LegalSection title="Your choice">
        <p>
          On your first visit we ask whether we may measure visits and page speed. Nothing beyond what the site strictly needs runs until you allow it. You can change your choice at any time.
        </p>
        <CookieSettingsButton className={cn(buttonVariants({ variant: "outline" }), "self-start")} />
      </LegalSection>

      <LegalSection title="Strictly necessary">
        <p>These keep the site and Studio working, and do not need your consent.</p>
        <div className="overflow-x-auto rounded-panel border">
          <table className="w-full min-w-150 text-left text-sm">
            <thead className="border-b text-foreground">
              <tr>
                <th scope="col" className="p-4 font-medium">Name</th>
                <th scope="col" className="p-4 font-medium">Type</th>
                <th scope="col" className="p-4 font-medium">Purpose</th>
                <th scope="col" className="p-4 font-medium">Duration</th>
              </tr>
            </thead>
            <tbody>
              {STORAGE.map((s) => (
                <tr key={s.name} className="border-b last:border-0">
                  <td className="p-4 font-mono text-foreground">{s.name}</td>
                  <td className="p-4">{s.kind}</td>
                  <td className="p-4">{s.purpose}</td>
                  <td className="p-4">{s.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection title="Analytics, with your consent">
        <p>
          If you allow analytics, we load <Strong>Vercel Web Analytics</Strong> and <Strong>Vercel Speed Insights</Strong>. They record page views, the referring page, your country, your type of device, browser and operating system, and how fast pages load. They set <Strong>no cookies</Strong>: visitors are counted with an identifier derived from the request that changes every day, so you are not followed across days or other websites. If you reject analytics, these scripts are not loaded at all.
        </p>
      </LegalSection>

      <LegalSection title="Other ways to control cookies">
        <p>
          Your browser lets you see and delete cookies and local storage, and block them for all or some sites. Blocking strictly necessary cookies may stop parts of the site or Studio from working.
        </p>
      </LegalSection>

      <LegalSection title="More information">
        <p>
          How we handle personal data is described in the <InlineLink href="/privacy">Privacy policy</InlineLink>. Questions: <InlineLink href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</InlineLink>.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
