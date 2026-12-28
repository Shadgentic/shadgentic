import type { Metadata } from "next"

import { InlineLink, LegalList, LegalPage, LegalSection, OPERATOR, Strong } from "@/components/legal"

export const metadata: Metadata = {
  title: "Terms and conditions · Shadgentic",
  description: "The terms for using the Shadgentic website, Figma library, command-line tool and Studio.",
}

export default function Terms() {
  return (
    <LegalPage title="Terms and conditions" lead="The terms for using Shadgentic: the website, the Figma library, the command-line tool and Studio.">
      <LegalSection title="Who we are">
        <p>
          Shadgentic is operated by <Strong>{OPERATOR.name}</Strong>, {OPERATOR.address} (“we”, “us”). By using Shadgentic you agree to these terms. If you use it for an organization, you confirm that you may accept them on its behalf. Contact: <InlineLink href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</InlineLink>.
        </p>
      </LegalSection>

      <LegalSection title="What Shadgentic is">
        <p>
          Shadgentic is a design system ecosystem built on shadcn/ui: a website with documentation and a component registry, a Figma library and Figma plugin, the shadgentic command-line tool, and Studio, where teams review and apply changes to their design system. Shadgentic is not affiliated with shadcn/ui or its authors.
        </p>
      </LegalSection>

      <LegalSection title="Licenses">
        <LegalList
          items={[
            <>The Figma library is licensed under <Strong>Creative Commons Attribution 4.0</Strong>: you may use and adapt it, commercially too, with attribution.</>,
            <>The component code, the specification, the contract schemas and the command-line tool are licensed under the <Strong>MIT License</Strong>, which keeps the shadcn/ui notice for the parts that come from it.</>,
            <>Studio, the Figma plugin, the hosted platform and the website itself are ours; using them gives you no ownership of them. Third-party material keeps its own license, listed in our third-party notices.</>,
          ]}
        />
      </LegalSection>

      <LegalSection title="Your account and your content">
        <p>
          You sign in to Studio with GitHub and are responsible for what happens under your account and for keeping your access secure. Your design systems, repositories, proposals and other content remain yours. You let us store and process them only as needed to provide Shadgentic to you, as described in the <InlineLink href="/privacy">Privacy policy</InlineLink>.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>You agree not to:</p>
        <LegalList
          items={[
            <>break the law, or infringe anyone’s rights, through Shadgentic;</>,
            <>try to access accounts, organizations or repositories you have no permission for;</>,
            <>disrupt, overload or probe the service beyond reasonable use, or get around its limits;</>,
            <>use Studio to resell or offer Shadgentic itself as a service without our written agreement.</>,
          ]}
        />
      </LegalSection>

      <LegalSection title="Public Beta and pricing">
        <p>
          Studio is in Public Beta and free of charge. Features may change, be limited or be withdrawn while it is in Beta. The prices on our <InlineLink href="/pricing">pricing page</InlineLink> apply only after the commercial launch. We will tell you before then, and you will be charged only if you explicitly choose a paid plan.
        </p>
      </LegalSection>

      <LegalSection title="Availability and warranty">
        <p>
          We work to keep Shadgentic available and correct, but provide it as it is and as available, without warranties beyond those the law requires. Keep your own copies of important work: your repositories remain the source of your design system.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          To the extent the law allows, we are not liable for indirect or consequential losses, or for lost profits, data or business. Our total liability is limited to the amounts you paid us in the twelve months before the claim, or €100 if you paid nothing. Nothing in these terms limits liability for intent, gross negligence, or death or personal injury, or the rights you have as a consumer under the law of the country where you live.
        </p>
      </LegalSection>

      <LegalSection title="Ending your use">
        <p>
          You may stop using Shadgentic and ask us to delete your Studio account at any time. We may suspend or end access that breaks these terms, after warning you where we reasonably can. Ending your use never deletes your contracts, components, patterns or themes from your own repositories.
        </p>
      </LegalSection>

      <LegalSection title="Law and disputes">
        <p>
          These terms are governed by the law of Spain. The courts of Spain have jurisdiction, except that, if you are a consumer, you may also bring a claim in the courts of the country where you live, and you keep the protection of its mandatory consumer law.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          We may update these terms. The date at the top shows the last update; significant changes are announced on the website, and to Studio users by email, before they take effect. Continuing to use Shadgentic after that means you accept them.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
