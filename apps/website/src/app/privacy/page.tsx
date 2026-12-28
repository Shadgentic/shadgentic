import type { Metadata } from "next"

import { InlineLink, LegalList, LegalPage, LegalSection, OPERATOR, Strong } from "@/components/legal"

export const metadata: Metadata = {
  title: "Privacy policy · Shadgentic",
  description: "How Shadgentic collects, uses and protects personal data.",
}

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy" lead="What personal data Shadgentic processes, why, for how long, and the rights you have over it.">
      <LegalSection title="Who we are">
        <p>
          Shadgentic is operated by <Strong>{OPERATOR.name}</Strong>, {OPERATOR.address} (“we”, “us”). We are the controller of the personal data described here. For any privacy question or request, write to{" "}
          <InlineLink href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</InlineLink>.
        </p>
      </LegalSection>

      <LegalSection title="What this policy covers">
        <p>
          This policy covers the website at shadgentic.com, including its documentation and component registry; the Shadgentic Figma library and Figma plugin; the shadgentic command-line tool; and Shadgentic Studio at studio.shadgentic.com.
        </p>
      </LegalSection>

      <LegalSection title="Data we process">
        <p>
          <Strong>Visiting the website.</Strong> Our hosting provider receives the technical data every web request carries: IP address, browser and device details, the page requested and the time. We use it to deliver the site and keep it secure, on the basis of our legitimate interest in running a reliable, safe service.
        </p>
        <p>
          <Strong>Analytics, only with your consent.</Strong> If you allow analytics, Vercel Web Analytics records page views, the referring page, your country and your type of device, browser and operating system, and Speed Insights records how fast pages load. Neither sets cookies, and visitors are counted with an identifier derived from the request that changes every day, so you are not followed across days or other websites. The legal basis is your consent, which you can withdraw at any time from Cookie settings in the footer.
        </p>
        <p>
          <Strong>Using Studio.</Strong> When you sign in to Studio with GitHub we receive and store your GitHub user ID, username, name and email addresses. We also store the organizations you create or join and your role in them, invitations, the Figma plugin connections you set up (kept as hashes), the changes proposed and reviewed, and an audit log of actions taken in each organization. With the GitHub App you install, Studio reads and writes the repositories you choose, to propose and save design system changes. We process this data to provide Studio under our agreement with you.
        </p>
        <p>
          <Strong>Plugin error reports.</Strong> When the Figma plugin fails to update a component, or hits an error, it sends a report to Studio, which emails it to us through Resend so we can fix it. A report holds what the plugin was doing, the error message (which can name your components and layers), the plugin version, your organization and the GitHub username you&apos;re signed in with. The legal basis is our legitimate interest in keeping the plugin working.
        </p>
        <p>
          <Strong>The command-line tool and the registry.</Strong> The shadgentic tool and the component registry download files from shadgentic.com; those requests are handled like any other website visit. The tool sends a proposal to Studio only when you run a command that does so.
        </p>
        <p>
          <Strong>Sending feedback.</Strong> The <InlineLink href="/feedback">Feedback</InlineLink> page asks for no name, email or account. A message holds only what you write, the rating and topic you choose, and the date; we do not record your IP address, browser details or cookies with it. It is sent to us by email through Resend and kept in our mailbox. Please leave personal details out of the text. The legal basis is our legitimate interest in improving Shadgentic.
        </p>
        <p>
          <Strong>Contacting us.</Strong> If you write to us, we use your message and email address to answer you.
        </p>
        <p>We do not sell personal data, use it for advertising, or make decisions about you by automated means alone.</p>
      </LegalSection>

      <LegalSection title="Who receives it">
        <p>We use these service providers, who process data on our behalf under data processing agreements:</p>
        <LegalList
          items={[
            <><Strong>Vercel Inc.</Strong>, hosting of the website and Studio, Web Analytics and Speed Insights.</>,
            <><Strong>Neon Inc.</Strong>, through Vercel, the database that holds Studio’s data.</>,
            <><Strong>GitHub Inc.</Strong>, sign-in to Studio and access to the repositories you connect, as you direct.</>,
            <><Strong>Resend Inc.</Strong>, delivery of Feedback page messages, Studio sign-in links and plugin error reports by email; Resend keeps a delivery log for a limited time.</>,
          ]}
        />
        <p>
          These providers may process data in the United States. Transfers rely on the European Commission’s adequacy decision for the EU-US Data Privacy Framework, where the provider is certified, or on the Commission’s Standard Contractual Clauses.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <LegalList
          items={[
            <>Request logs: as long as our hosting provider keeps them for delivery and security.</>,
            <>Analytics: kept only as aggregated statistics.</>,
            <>Studio account and organization data: while your account exists; deleted when you ask us to delete it, except where the law requires us to keep it.</>,
            <>Feedback messages: in our mailbox for as long as they help us improve Shadgentic; we delete one on request if you can point us to it.</>,
            <>Plugin error reports: in our mailbox for as long as they help us fix the plugin; we delete one on request.</>,
            <>Studio sign-in sessions: 30 days.</>,
            <>Your cookie choice: 12 months, then we ask again.</>,
          ]}
        />
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          Under the General Data Protection Regulation you may ask us for access to your personal data, its correction or deletion, a copy in a portable format, or a restriction of its processing, and you may object to processing based on our legitimate interests. Where we rely on your consent, you may withdraw it at any time, without affecting what was done before. Write to <InlineLink href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</InlineLink>; we answer within one month.
        </p>
        <p>
          You may also complain to a data protection authority: the Estonian Data Protection Inspectorate (Andmekaitse Inspektsioon), the Spanish Data Protection Agency (Agencia Española de Protección de Datos), or the authority where you live or work.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          Data is encrypted in transit. Studio keeps sign-in sessions and plugin connections only as hashes, gives each person the access of their role, and records every approval in an audit log.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>Shadgentic is meant for professionals and is not directed at children under 16.</p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          We will update this policy when what we do changes, and show the date of the last update at the top. Significant changes are announced on the website, and to Studio users by email. See also the <InlineLink href="/cookies">Cookies policy</InlineLink> and the <InlineLink href="/terms">Terms and conditions</InlineLink>.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
