// The pricing page's plans: priced by design system and approvers. A design system is one Studio
// company (its repository and its main Figma library). Only approvers pay: the people who can approve
// changes (Reviewers, Admins and the Owner); Contributors and Viewers are free. Every plan has every
// feature. Prices apply after the Public Beta, in EUR, excluding taxes, after a 14-day trial; today
// everything is free. There is no free plan after the Beta. A feature Shadgentic doesn't have yet is
// marked upcoming until it is released.

export interface Feature {
  text: string
  upcoming?: boolean
}

export const DESIGN_SYSTEM = {
  name: "Design system",
  audience: "One design system, for a person or a team",
  /** Monthly, after the Beta: the design system with its first approver, then each further approver. */
  base: 49,
  approver: 29,
  /** Yearly billing: two months free. */
  yearlyMonths: 10,
  includes: "Every feature, for one design system:",
  features: [
    { text: "1 approver included, more for €29 a month each" },
    { text: "Unlimited Contributors and Viewers, free" },
    { text: "Your repository and your main Figma library" },
    { text: "The Figma plugin, with changes both ways" },
    { text: "Changes reviewed in Studio, merged as pull requests" },
    { text: "Roles, invitations and the audit log" },
    { text: "Email support" },
  ] satisfies Feature[],
}

export const ORGANIZATION = {
  name: "Organization",
  audience: "Several design systems, or needs beyond one team",
  includes: "Everything in Design system, plus:",
  features: [
    { text: "Approvers priced for your organization" },
    { text: "Invoices and custom terms" },
    { text: "Priority support and onboarding" },
    { text: "Several design systems", upcoming: true },
    { text: "SSO and SAML", upcoming: true },
    { text: "Self-hosted option", upcoming: true },
  ] satisfies Feature[],
  contact: "mailto:hello@shadgentic.com?subject=Shadgentic%20for%20organizations",
}

/** What a design system costs a month after the Beta, with this many approvers. */
export const monthly = (approvers: number) => DESIGN_SYSTEM.base + DESIGN_SYSTEM.approver * Math.max(0, approvers - 1)

export const FAQ: [string, string][] = [
  ["Who pays?", "Only approvers: the people who can approve changes, that is Reviewers, Admins and the Owner. Contributors, who propose changes from Figma or code, and Viewers are free."],
  ["Is Shadgentic free?", "The Figma library, the CLI and the contracts are free. Studio is free during the Public Beta; after it, Studio needs a paid plan."],
  ["Is there a trial?", "Yes. After the Beta, every new design system starts with a 14-day free trial."],
  ["Will there be a free Studio plan?", "No. Studio is a hosted service that costs money to run, so after the Beta it is paid. The library, the CLI and the contracts stay free."],
  ["Do I need a credit card during the Beta?", "No."],
  ["Will I be charged when the Beta ends?", "Only if you choose a plan. We will tell you before the Beta ends."],
  ["What if I stop using Studio?", "Your design system lives in your repository and your Figma files. Nothing is deleted from them, and they keep working without Studio."],
  ["Can I use Shadgentic commercially during the Beta?", "Yes, subject to the licenses and our terms."],
]
