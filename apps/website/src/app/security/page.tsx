import type { Metadata } from "next"

import { InlineLink, LegalList, LegalPage, LegalSection, OPERATOR, Strong } from "@/components/legal"

export const metadata: Metadata = {
  title: "Security · Shadgentic",
  description: "How to report a security vulnerability in Shadgentic, and what happens next.",
}

const EMAIL = "security@shadgentic.com"
const ADVISORY = "https://github.com/Shadgentic/shadgentic/security/advisories/new"

export default function Security() {
  return (
    <LegalPage title="Security" lead="How to report a security vulnerability in Shadgentic, what we commit to, and how we work with you." updated="29 December 2026">
      <LegalSection title="Reporting a vulnerability">
        <p>
          If you believe you have found a security vulnerability, tell us privately. Write to <InlineLink href={`mailto:${EMAIL}`}>{EMAIL}</InlineLink>, or report it through{" "}
          <InlineLink href={ADVISORY}>GitHub&apos;s private vulnerability reporting</InlineLink> on our public repository. Please don&apos;t open a public issue, post it elsewhere or tell others before it is fixed.
        </p>
        <p>A good report says what is affected, the steps to reproduce it, and what an attacker could do with it. A short proof of concept helps.</p>
      </LegalSection>

      <LegalSection title="Scope">
        <p>
          <Strong>In scope:</Strong>
        </p>
        <LegalList
          items={[
            <>Shadgentic Studio at studio.shadgentic.com and each organization&apos;s address (&lt;organization&gt;.shadgentic.com).</>,
            <>The Shadgentic Figma plugin.</>,
            <>The shadgentic command-line tool on npm.</>,
            <>The website at shadgentic.com, its component registry, and the public repository github.com/Shadgentic/shadgentic.</>,
          ]}
        />
        <p>
          <Strong>Out of scope:</Strong>
        </p>
        <LegalList
          items={[
            <>Denial of service, load testing, spam and social engineering of people or providers.</>,
            <>Vulnerabilities in the services we build on (Vercel, Neon, GitHub, Resend, Figma): report those to them.</>,
            <>Findings with no realistic security impact, such as missing headers on pages without sensitive data, or reports from automated scanners alone.</>,
          ]}
        />
      </LegalSection>

      <LegalSection title="What to expect">
        <LegalList
          items={[
            <>We acknowledge your report within 3 business days.</>,
            <>We assess it, keep you updated, and tell you when it is fixed.</>,
            <>We fix critical vulnerabilities within 30 days, and others as soon as we reasonably can.</>,
            <>If you wish, we credit you by name when we disclose the fix. We don&apos;t offer cash rewards at this time.</>,
          ]}
        />
      </LegalSection>

      <LegalSection title="Safe harbor">
        <p>We will not take legal action against you, or ask anyone else to, for research that follows this policy in good faith. That means you:</p>
        <LegalList
          items={[
            <>Only access, change or delete data you own, or the minimum needed to show the problem, and stop and tell us as soon as you reach data that isn&apos;t yours.</>,
            <>Don&apos;t degrade the service for others, and use test accounts and organizations of your own.</>,
            <>Give us reasonable time to fix the problem before you disclose it.</>,
          ]}
        />
        <p>If someone else brings a claim against you for such research, we will make clear that you acted under this policy.</p>
      </LegalSection>

      <LegalSection title="Disclosure">
        <p>
          We coordinate disclosure with you. We publish details once a fix is released, or after 90 days from your report, whichever comes first, unless we agree otherwise together. Affected organizations hear from us directly when a problem
          touches their data.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Security reports: <InlineLink href={`mailto:${EMAIL}`}>{EMAIL}</InlineLink>. Anything else: <InlineLink href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</InlineLink>. Shadgentic is operated by {OPERATOR.name}, {OPERATOR.address}.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
