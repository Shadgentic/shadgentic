// The pricing page's plans and comparison, from the Pricing frames of the Shadgentic Website Figma file.
// Prices apply after the Public Beta, in EUR, excluding taxes; today every plan is €0. There is no free
// plan after the Beta. A feature Shadgentic doesn't have yet is marked upcoming, in the plans and in
// the comparison, until it is released.

export type Billing = "monthly" | "yearly"

export interface Plan {
  name: string
  audience: string
  /** Price per month: monthly, then yearly (20% less). */
  price: { monthly: string; yearly: string; yearlyTotal: string }
  recommended?: boolean
  includes: string
  features: { text: string; upcoming?: boolean }[]
}

export const PLANS: Plan[] = [
  {
    name: "Professional",
    audience: "Independent designers and developers",
    price: { monthly: "€39", yearly: "€31.20", yearlyTotal: "€374.40" },
    includes: "Includes:",
    features: [
      { text: "1 editor, unlimited viewers" },
      { text: "Bidirectional sync" },
      { text: "AI Theme Builder", upcoming: true },
      { text: "AI component and pattern assessment", upcoming: true },
      { text: "Health history, 90 days", upcoming: true },
      { text: "1,000 AI credits a month", upcoming: true },
    ],
  },
  {
    name: "Team",
    audience: "Collaborative product and design system teams",
    price: { monthly: "€149", yearly: "€119.20", yearlyTotal: "€1,430.40" },
    recommended: true,
    includes: "Everything in Professional, plus:",
    features: [
      { text: "5 editors" },
      { text: "Collaborative proposals and approvals" },
      { text: "Impact analysis" },
      { text: "Cross-file Figma validation", upcoming: true },
      { text: "Private registries", upcoming: true },
      { text: "5,000 AI credits a month", upcoming: true },
    ],
  },
  {
    name: "Business",
    audience: "Organizations operating at scale",
    price: { monthly: "€349", yearly: "€279.20", yearlyTotal: "€3,350.40" },
    includes: "Everything in Team, plus:",
    features: [
      { text: "15 editors" },
      { text: "Multiple design systems", upcoming: true },
      { text: "Scheduled health assessments", upcoming: true },
      { text: "Advanced governance", upcoming: true },
      { text: "Organization-wide reporting", upcoming: true },
      { text: "15,000 AI credits a month", upcoming: true },
    ],
  },
]

export const ENTERPRISE = {
  name: "Enterprise",
  audience: "Complex organizations",
  includes: "Everything in Business, plus:",
  features: [
    { text: "Custom seats" },
    { text: "Dedicated support" },
    { text: "SSO and SAML", upcoming: true },
    { text: "Custom integrations", upcoming: true },
    { text: "Advanced audits", upcoming: true },
    { text: "Self-hosted option", upcoming: true },
  ],
}

/** A comparison cell: true is a check, false a dash, a string its text. */
export type Cell = boolean | string

export const COLUMNS = ["Professional", "Team", "Business", "Enterprise"]

export const COMPARISON: { group: string; rows: { feature: string; upcoming?: boolean; cells: Cell[] }[] }[] = [
  {
    group: "Workspace and collaboration",
    rows: [
      { feature: "Editors included", cells: ["1", "5", "15", "Custom"] },
      { feature: "Viewers", cells: ["Unlimited", "Unlimited", "Unlimited", "Unlimited"] },
      { feature: "Additional editors", cells: [false, "€19/mo", "€19/mo", "Custom"] },
      { feature: "Role-based permissions", cells: [false, true, true, true] },
      { feature: "Organization management", cells: [false, false, true, true] },
      { feature: "Multiple design systems", upcoming: true, cells: [false, false, "Unlimited", "Unlimited"] },
      { feature: "Guest reviewers", upcoming: true, cells: [false, true, true, true] },
    ],
  },
  {
    group: "Contracts, themes and components",
    rows: [
      { feature: "Tokens, components and patterns", cells: ["Unlimited", "Unlimited", "Unlimited", "Unlimited"] },
      { feature: "Contracts, CLI and Git integration", cells: [true, true, true, true] },
      { feature: "Collaborative proposals", cells: [false, true, true, true] },
      { feature: "Several active themes", upcoming: true, cells: ["Unlimited", "Unlimited", "Unlimited", "Unlimited"] },
      { feature: "Color modes beyond light and dark", upcoming: true, cells: ["Unlimited", "Unlimited", "Unlimited", "Unlimited"] },
      { feature: "Predictive impact analysis", upcoming: true, cells: [false, true, true, true] },
    ],
  },
  {
    group: "Figma and code",
    rows: [
      { feature: "Figma plugin and manual sync", cells: [true, true, true, true] },
      { feature: "Bidirectional sync", cells: [true, true, true, true] },
      { feature: "Figma library connections", upcoming: true, cells: ["3", "10", "30", "Custom"] },
      { feature: "Product Figma file connections", upcoming: true, cells: ["5", "25", "100", "Custom"] },
      { feature: "Repository connections", upcoming: true, cells: ["3", "10", "30", "Custom"] },
      { feature: "Automated sync and managed CI/CD", upcoming: true, cells: [false, true, true, true] },
    ],
  },
  {
    group: "System health",
    rows: [
      { feature: "Health dashboard and checks", cells: [true, true, true, true] },
      { feature: "Design-code parity", cells: [true, true, true, true] },
      { feature: "Health history", upcoming: true, cells: ["90 days", "1 year", "Unlimited", "Unlimited"] },
      { feature: "Scheduled assessments", upcoming: true, cells: [false, "Weekly", "Daily", "Custom"] },
      { feature: "Health gates", upcoming: true, cells: [false, true, true, true] },
      { feature: "Organization-wide reporting", upcoming: true, cells: [false, false, true, true] },
    ],
  },
  {
    group: "AI intelligence",
    rows: [
      { feature: "AI credits", upcoming: true, cells: ["1,000/mo", "5,000/mo", "15,000/mo", "Custom"] },
      { feature: "Studio AI assistant and Theme Builder", upcoming: true, cells: [true, true, true, true] },
      { feature: "AI component and pattern assessment", upcoming: true, cells: ["Limited", true, true, true] },
      { feature: "AI pattern discovery", upcoming: true, cells: [false, true, true, true] },
      { feature: "Bring your own API key", upcoming: true, cells: [true, true, true, true] },
      { feature: "Custom AI providers", upcoming: true, cells: [false, false, true, true] },
    ],
  },
  {
    group: "Documentation and governance",
    rows: [
      { feature: "Contract-generated documentation", cells: [true, true, true, true] },
      { feature: "Approval workflows", cells: [false, true, true, true] },
      { feature: "Audit logs", cells: ["Basic", true, true, true] },
      { feature: "Hosted documentation", upcoming: true, cells: [true, true, true, true] },
      { feature: "Custom domain and private portal", upcoming: true, cells: [false, true, true, true] },
      { feature: "Private registries", upcoming: true, cells: [false, true, true, true] },
    ],
  },
  {
    group: "Security and support",
    rows: [
      { feature: "Email support", cells: [true, true, true, true] },
      { feature: "Priority support", cells: [false, false, true, true] },
      { feature: "Custom SLA", cells: [false, false, false, true] },
      { feature: "SSO/SAML and SCIM", upcoming: true, cells: [false, false, false, true] },
      { feature: "Self-hosted deployment", upcoming: true, cells: [false, false, false, "Optional"] },
    ],
  },
]

export const FAQ: [string, string][] = [
  ["Is Shadgentic free?", "The Figma library, the CLI and the contracts are free. Studio is free during the Public Beta; after it, Studio needs a paid plan."],
  ["Do I need a credit card during the Beta?", "No."],
  ["Will there be a free Studio plan?", "No. Studio is a hosted service that costs money to run, so after the Beta it is paid. The library, the CLI and the contracts stay free."],
  ["What does Upcoming mean?", "The feature is planned for that plan but not released yet. During the Beta you get every released feature, whatever the plan."],
  ["Will I be charged when the Beta ends?", "Only if you choose a plan. We will tell you before the Beta ends."],
  ["Do viewers need a paid subscription?", "No. Paid plans include editor seats for the people who manage and change the design system."],
  ["What if I stop using Studio?", "Your design system lives in your repository and your Figma files. Nothing is deleted from them, and they keep working without Studio."],
  ["Can I use Shadgentic commercially during the Beta?", "Yes, subject to the licenses and our terms."],
]
