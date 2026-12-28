// The pricing page's plans and comparison, from the Pricing frames of the Shadgentic Website Figma file.
// Prices apply after the Public Beta, in EUR, excluding taxes; today every plan is €0.

export type Billing = "monthly" | "yearly"

export interface Plan {
  name: string
  audience: string
  /** Price per month: monthly, then yearly (20% less). Community is free forever. */
  price?: { monthly: string; yearly: string; yearlyTotal: string }
  recommended?: boolean
  includes: string
  features: { text: string; upcoming?: boolean }[]
}

export const PLANS: Plan[] = [
  {
    name: "Community",
    audience: "Learning and independent experimentation",
    includes: "Includes:",
    features: [
      { text: "1 editor, unlimited viewers" },
      { text: "Local contract validation" },
      { text: "Core documentation" },
      { text: "Community themes and patterns" },
      { text: "Basic health dashboard" },
      { text: "100 trial AI credits" },
    ],
  },
  {
    name: "Professional",
    audience: "Independent designers and developers",
    price: { monthly: "€39", yearly: "€31.20", yearlyTotal: "€374.40" },
    includes: "Everything in Community, plus:",
    features: [
      { text: "Unlimited themes" },
      { text: "AI Theme Builder" },
      { text: "Bidirectional sync" },
      { text: "AI component and pattern assessment" },
      { text: "Health history, 90 days" },
      { text: "1,000 AI credits a month" },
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
      { text: "Cross-file Figma validation" },
      { text: "Impact analysis" },
      { text: "Private registries", upcoming: true },
      { text: "5,000 AI credits a month" },
    ],
  },
  {
    name: "Business",
    audience: "Organizations operating at scale",
    price: { monthly: "€349", yearly: "€279.20", yearlyTotal: "€3,350.40" },
    includes: "Everything in Team, plus:",
    features: [
      { text: "15 editors" },
      { text: "Multiple design systems" },
      { text: "Scheduled health assessments" },
      { text: "Advanced governance" },
      { text: "Organization-wide reporting" },
      { text: "15,000 AI credits a month" },
    ],
  },
]

export const ENTERPRISE = {
  name: "Enterprise",
  audience: "Complex organizations",
  includes: "Everything in Business, plus:",
  features: [
    { text: "Custom seats" },
    { text: "SSO and SAML" },
    { text: "Custom integrations" },
    { text: "Advanced audits" },
    { text: "Dedicated support" },
    { text: "Self-hosted option", upcoming: true },
  ],
}

/** A comparison cell: true is a check, false a dash, a string its text. */
export type Cell = boolean | string

export const COLUMNS = ["Community", "Professional", "Team", "Business", "Enterprise"]

export const COMPARISON: { group: string; rows: { feature: string; upcoming?: boolean; cells: Cell[] }[] }[] = [
  {
    group: "Workspace and collaboration",
    rows: [
      { feature: "Editors included", cells: ["1", "1", "5", "15", "Custom"] },
      { feature: "Viewers", cells: ["Unlimited", "Unlimited", "Unlimited", "Unlimited", "Unlimited"] },
      { feature: "Additional editors", cells: [false, false, "€19/mo", "€19/mo", "Custom"] },
      { feature: "Design systems", cells: ["1", "1", "1", "Unlimited", "Unlimited"] },
      { feature: "Guest reviewers", cells: [false, false, true, true, true] },
      { feature: "Role-based permissions", cells: [false, false, true, true, true] },
      { feature: "Organization management", cells: [false, false, false, true, true] },
    ],
  },
  {
    group: "Contracts, themes and components",
    rows: [
      { feature: "Tokens, components and patterns", cells: ["Unlimited", "Unlimited", "Unlimited", "Unlimited", "Unlimited"] },
      { feature: "Contracts, CLI and Git integration", cells: [true, true, true, true, true] },
      { feature: "Active themes", cells: ["2", "Unlimited", "Unlimited", "Unlimited", "Unlimited"] },
      { feature: "Color modes", cells: ["Unlimited", "Unlimited", "Unlimited", "Unlimited", "Unlimited"] },
      { feature: "Collaborative proposals", cells: [false, false, true, true, true] },
      { feature: "Predictive impact analysis", cells: [false, false, true, true, true] },
    ],
  },
  {
    group: "Figma and code",
    rows: [
      { feature: "Figma plugin and manual sync", cells: [true, true, true, true, true] },
      { feature: "Bidirectional sync", cells: [false, true, true, true, true] },
      { feature: "Figma library connections", cells: ["1", "3", "10", "30", "Custom"] },
      { feature: "Product Figma file connections", cells: ["1", "5", "25", "100", "Custom"] },
      { feature: "Repository connections", cells: ["1", "3", "10", "30", "Custom"] },
      { feature: "Automated sync and managed CI/CD", cells: [false, false, true, true, true] },
    ],
  },
  {
    group: "System health",
    rows: [
      { feature: "Health dashboard and checks", cells: [true, true, true, true, true] },
      { feature: "Design-code parity", cells: ["Basic", true, true, true, true] },
      { feature: "Health history", cells: [false, "90 days", "1 year", "Unlimited", "Unlimited"] },
      { feature: "Scheduled assessments", cells: [false, false, "Weekly", "Daily", "Custom"] },
      { feature: "Health gates", cells: [false, false, true, true, true] },
      { feature: "Organization-wide reporting", cells: [false, false, false, true, true] },
    ],
  },
  {
    group: "AI intelligence",
    rows: [
      { feature: "AI credits", cells: ["100 trial", "1,000/mo", "5,000/mo", "15,000/mo", "Custom"] },
      { feature: "Studio AI assistant and Theme Builder", cells: ["Trial", true, true, true, true] },
      { feature: "AI component and pattern assessment", cells: [false, "Limited", true, true, true] },
      { feature: "AI pattern discovery", cells: [false, false, true, true, true] },
      { feature: "Bring your own API key", cells: [true, true, true, true, true] },
      { feature: "Custom AI providers", cells: [false, false, false, true, true] },
    ],
  },
  {
    group: "Documentation and governance",
    rows: [
      { feature: "Contract-generated documentation", cells: [true, true, true, true, true] },
      { feature: "Hosted documentation", upcoming: true, cells: [false, true, true, true, true] },
      { feature: "Custom domain and private portal", cells: [false, false, true, true, true] },
      { feature: "Approval workflows", cells: [false, false, true, true, true] },
      { feature: "Audit logs", cells: [false, "Basic", true, true, true] },
      { feature: "Private registries", upcoming: true, cells: [false, false, true, true, true] },
    ],
  },
  {
    group: "Security and support",
    rows: [
      { feature: "Email support", cells: [false, true, true, true, true] },
      { feature: "Priority support", cells: [false, false, false, true, true] },
      { feature: "SSO/SAML and SCIM", cells: [false, false, false, false, true] },
      { feature: "Custom SLA", cells: [false, false, false, false, true] },
      { feature: "Self-hosted deployment", upcoming: true, cells: [false, false, false, false, "Optional"] },
    ],
  },
]

export const FAQ: [string, string][] = [
  ["Is Shadgentic free?", "Yes. The Figma library, open contract specifications, CLI and core validation tools remain free. Studio is free during Public Beta."],
  ["Do I need a credit card during Beta?", "No."],
  ["Do viewers need a paid subscription?", "No. Paid subscriptions include editor seats for active management and evolution."],
  ["Are AI features unlimited?", "Managed AI includes usage allowances. Additional consumption may be purchased separately, or a supported personal API key used where available."],
  ["Will I be charged when Beta ends?", "No. You will be notified before launch and charged only if you explicitly select a paid subscription."],
  ["What is the difference between a design system and a theme?", "A design system defines components, patterns, contracts and governance. A theme defines the visual language applied to that system. Multiple themes can share one system."],
  ["What happens if I cancel?", "Your design system remains yours. Existing assets and exports are preserved. Paid Studio capabilities become restricted according to remaining entitlements."],
  ["Can I use Shadgentic commercially during Beta?", "Yes, subject to applicable licenses and terms."],
]
